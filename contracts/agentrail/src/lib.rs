#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, Bytes,
    BytesN, Env, String, Symbol,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    Unauthorized = 3,
    AllowanceNotFound = 4,
    AllowanceExpired = 5,
    AllowanceExceeded = 6,
    AllowanceInactive = 7,
    InvalidAmount = 8,
    InvalidFeeBps = 9,
    ContractPaused = 10,
    EscrowAlreadyExists = 11,
    EscrowNotFound = 12,
    EscrowAlreadySettled = 13,
    InvalidTaskProof = 14,
    EscrowNotExpired = 15,
    EscrowExpired = 16,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ScopedAllowance {
    pub owner: Address,
    pub agent: Address,
    pub max_stroops: i128,
    pub spent_stroops: i128,
    pub valid_until: u64,
    pub active: bool,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum EscrowStatus {
    Locked = 0,
    Released = 1,
    Refunded = 2,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TaskEscrow {
    pub client: Address,
    pub amount_stroops: i128,
    pub expected_hash: BytesN<32>,
    pub deadline: u64,
    pub status: EscrowStatus,
    pub worker: Option<Address>,
}

#[contracttype]
pub enum DataKey {
    Admin,
    Token,
    Treasury,
    ProtocolFeeBps,
    Paused,
    Allowance(Address, Address), // (Owner, Agent)
    Escrow(Symbol),              // task_id
}

const ALLOWANCE_EVENT: Symbol = symbol_short!("allowance");
const SPEND_EVENT: Symbol = symbol_short!("spend");
const FEE_EVENT: Symbol = symbol_short!("fee");
const CIRCUIT_EVENT: Symbol = symbol_short!("circuit");
const ESCROW_EVENT: Symbol = symbol_short!("escrow");

/// Maximum protocol fee is 500 bps (5.00%). Default is 20 bps (0.20%).
pub const MAX_FEE_BPS: u32 = 500;
pub const DEFAULT_FEE_BPS: u32 = 20;
pub const CONTRACT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[contract]
pub struct AgentRailContract;

impl AgentRailContract {
    fn compute_fee_split(env: &Env, amount: i128) -> (i128, i128, Option<Address>) {
        let fee_bps: u32 = env
            .storage()
            .instance()
            .get(&DataKey::ProtocolFeeBps)
            .unwrap_or(0);
        let fee_amount = if fee_bps > 0 {
            (amount * fee_bps as i128) / 10_000
        } else {
            0
        };
        let net_amount = amount - fee_amount;
        let treasury: Option<Address> = env.storage().instance().get(&DataKey::Treasury);
        (net_amount, fee_amount, treasury)
    }

    fn require_token(env: &Env) -> Result<Address, Error> {
        env.storage()
            .instance()
            .get(&DataKey::Token)
            .ok_or(Error::NotInitialized)
    }

    fn require_admin(env: &Env) -> Result<Address, Error> {
        let admin: Address = env
            .storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(Error::NotInitialized)?;
        admin.require_auth();
        Ok(admin)
    }
}

#[contractimpl]
impl AgentRailContract {
    /// Return the contract semver string matching Cargo.toml
    pub fn get_version(env: Env) -> String {
        String::from_str(&env, CONTRACT_VERSION)
    }

    /// Initialize the AgentRail Vault contract with an admin, SEP-41 settlement token (e.g. Native XLM SAC or USDC SAC),
    /// treasury address for protocol monetization, and initial fee basis points.
    pub fn initialize(
        env: Env,
        admin: Address,
        token: Address,
        treasury: Address,
        fee_bps: u32,
    ) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(Error::AlreadyInitialized);
        }
        if fee_bps > MAX_FEE_BPS {
            return Err(Error::InvalidFeeBps);
        }

        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::Treasury, &treasury);
        env.storage()
            .instance()
            .set(&DataKey::ProtocolFeeBps, &fee_bps);
        env.storage().instance().set(&DataKey::Paused, &false);
        Ok(())
    }

    /// Emergency Circuit Breaker: Freeze all spend & escrow settlement transactions (requires admin auth).
    pub fn pause(env: Env) -> Result<(), Error> {
        let admin = Self::require_admin(&env)?;
        env.storage().instance().set(&DataKey::Paused, &true);
        env.events()
            .publish((CIRCUIT_EVENT, symbol_short!("pause")), (admin,));
        Ok(())
    }

    /// Unfreeze contract and restore operations (requires admin auth).
    pub fn unpause(env: Env) -> Result<(), Error> {
        let admin = Self::require_admin(&env)?;
        env.storage().instance().set(&DataKey::Paused, &false);
        env.events()
            .publish((CIRCUIT_EVENT, symbol_short!("unpause")), (admin,));
        Ok(())
    }

    /// Query current pause circuit breaker state.
    pub fn is_paused(env: Env) -> bool {
        env.storage()
            .instance()
            .get(&DataKey::Paused)
            .unwrap_or(false)
    }

    /// Admin configuration to adjust protocol monetization fee & treasury address.
    pub fn set_protocol_fee(env: Env, treasury: Address, fee_bps: u32) -> Result<(), Error> {
        Self::require_admin(&env)?;

        if fee_bps > MAX_FEE_BPS {
            return Err(Error::InvalidFeeBps);
        }

        env.storage().instance().set(&DataKey::Treasury, &treasury);
        env.storage()
            .instance()
            .set(&DataKey::ProtocolFeeBps, &fee_bps);

        env.events()
            .publish((FEE_EVENT, symbol_short!("set")), (treasury, fee_bps));

        Ok(())
    }

    /// Retrieve the current protocol fee configuration: (treasury_address, fee_bps).
    pub fn get_protocol_fee(env: Env) -> Result<(Address, u32), Error> {
        let treasury: Address = env
            .storage()
            .instance()
            .get(&DataKey::Treasury)
            .ok_or(Error::NotInitialized)?;
        let fee_bps: u32 = env
            .storage()
            .instance()
            .get(&DataKey::ProtocolFeeBps)
            .unwrap_or(DEFAULT_FEE_BPS);
        Ok((treasury, fee_bps))
    }

    /// Grant a scoped allowance from a human owner to an autonomous AI agent keypair.
    /// Owner should also `approve(owner, contract_id, max_stroops, exp_ledger)` on the underlying SAC token
    /// so the agent can pull autonomous micro-spends via `execute_spend` without further owner signatures.
    pub fn grant_allowance(
        env: Env,
        owner: Address,
        agent: Address,
        max_stroops: i128,
        valid_until: u64,
    ) -> Result<(), Error> {
        owner.require_auth();

        if max_stroops <= 0 {
            return Err(Error::InvalidAmount);
        }

        let allowance = ScopedAllowance {
            owner: owner.clone(),
            agent: agent.clone(),
            max_stroops,
            spent_stroops: 0,
            valid_until,
            active: true,
        };

        let key = DataKey::Allowance(owner.clone(), agent.clone());
        env.storage().persistent().set(&key, &allowance);

        env.events()
            .publish((ALLOWANCE_EVENT, symbol_short!("grant")), (owner, agent, max_stroops));

        Ok(())
    }

    /// Execute an autonomous micro-spend from an agent's active allowance.
    /// Enforces on-chain caps/expiry, settles real SEP-41 SAC token transfers via `transfer_from`,
    /// and routes the protocol fee split atomically to the treasury.
    pub fn execute_spend(
        env: Env,
        owner: Address,
        agent: Address,
        destination: Address,
        amount: i128,
    ) -> Result<(), Error> {
        if Self::is_paused(env.clone()) {
            return Err(Error::ContractPaused);
        }

        agent.require_auth();

        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }

        let key = DataKey::Allowance(owner.clone(), agent.clone());
        let mut allowance: ScopedAllowance = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::AllowanceNotFound)?;

        if !allowance.active {
            return Err(Error::AllowanceInactive);
        }

        let now = env.ledger().timestamp();
        if now > allowance.valid_until {
            return Err(Error::AllowanceExpired);
        }

        let new_spent = allowance
            .spent_stroops
            .checked_add(amount)
            .ok_or(Error::AllowanceExceeded)?;
        if new_spent > allowance.max_stroops {
            return Err(Error::AllowanceExceeded);
        }

        // Checks-Effects-Interactions: persist allowance deduction before external SAC token transfer
        allowance.spent_stroops = new_spent;
        env.storage().persistent().set(&key, &allowance);

        let token_addr = Self::require_token(&env)?;
        let (net_amount, fee_amount, treasury_opt) = Self::compute_fee_split(&env, amount);
        let token_client = token::Client::new(&env, &token_addr);
        let spender = env.current_contract_address();

        token_client.transfer_from(&spender, &owner, &destination, &net_amount);

        env.events()
            .publish((SPEND_EVENT, symbol_short!("exec")), (agent, destination, net_amount));

        if fee_amount > 0 {
            if let Some(treasury) = treasury_opt {
                token_client.transfer_from(&spender, &owner, &treasury, &fee_amount);
                env.events()
                    .publish((FEE_EVENT, symbol_short!("route")), (treasury, fee_amount));
            }
        }

        Ok(())
    }

    /// Revoke an active allowance immediately (emergency stop).
    pub fn revoke_allowance(env: Env, owner: Address, agent: Address) -> Result<(), Error> {
        owner.require_auth();

        let key = DataKey::Allowance(owner.clone(), agent.clone());
        let mut allowance: ScopedAllowance = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::AllowanceNotFound)?;

        allowance.active = false;
        env.storage().persistent().set(&key, &allowance);

        env.events()
            .publish((ALLOWANCE_EVENT, symbol_short!("revoke")), (owner, agent));

        Ok(())
    }

    /// Fetch allowance status
    pub fn get_allowance(env: Env, owner: Address, agent: Address) -> Option<ScopedAllowance> {
        let key = DataKey::Allowance(owner, agent);
        env.storage().persistent().get(&key)
    }

    // ─── Proof-of-Task Conditional Escrow ──────────────────────────────────

    /// Lock SEP-41 tokens into trustless contract custody against a SHA-256 task commitment.
    /// Funds can ONLY be released if a worker submits the matching raw preimage before `deadline`.
    pub fn lock_task_escrow(
        env: Env,
        client: Address,
        task_id: Symbol,
        expected_hash: BytesN<32>,
        amount: i128,
        deadline: u64,
    ) -> Result<(), Error> {
        if Self::is_paused(env.clone()) {
            return Err(Error::ContractPaused);
        }

        client.require_auth();

        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if deadline <= env.ledger().timestamp() {
            return Err(Error::EscrowExpired);
        }

        let key = DataKey::Escrow(task_id.clone());
        if env.storage().persistent().has(&key) {
            return Err(Error::EscrowAlreadyExists);
        }

        let token_addr = Self::require_token(&env)?;
        let token_client = token::Client::new(&env, &token_addr);
        let vault = env.current_contract_address();

        // Persist escrow before external transfer (Checks-Effects-Interactions)
        let escrow = TaskEscrow {
            client: client.clone(),
            amount_stroops: amount,
            expected_hash,
            deadline,
            status: EscrowStatus::Locked,
            worker: None,
        };
        env.storage().persistent().set(&key, &escrow);

        token_client.transfer(&client, &vault, &amount);

        env.events()
            .publish((ESCROW_EVENT, symbol_short!("lock")), (task_id, client, amount));

        Ok(())
    }

    /// Release escrowed tokens to a worker agent upon on-chain SHA-256 verification of `preimage`.
    /// Atomically verifies `sha256(preimage) == expected_hash` and routes protocol fee to treasury.
    pub fn release_task_escrow(
        env: Env,
        task_id: Symbol,
        worker: Address,
        preimage: Bytes,
    ) -> Result<(), Error> {
        if Self::is_paused(env.clone()) {
            return Err(Error::ContractPaused);
        }

        worker.require_auth();

        let key = DataKey::Escrow(task_id.clone());
        let mut escrow: TaskEscrow = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::EscrowNotFound)?;

        if escrow.status != EscrowStatus::Locked {
            return Err(Error::EscrowAlreadySettled);
        }
        if env.ledger().timestamp() > escrow.deadline {
            return Err(Error::EscrowExpired);
        }

        let computed_hash: BytesN<32> = env.crypto().sha256(&preimage).into();
        if computed_hash != escrow.expected_hash {
            return Err(Error::InvalidTaskProof);
        }

        // Update state before external token transfers to guarantee reentrancy & replay immunity
        escrow.status = EscrowStatus::Released;
        escrow.worker = Some(worker.clone());
        env.storage().persistent().set(&key, &escrow);

        let token_addr = Self::require_token(&env)?;
        let (net_amount, fee_amount, treasury_opt) =
            Self::compute_fee_split(&env, escrow.amount_stroops);
        let token_client = token::Client::new(&env, &token_addr);
        let vault = env.current_contract_address();

        token_client.transfer(&vault, &worker, &net_amount);

        env.events().publish(
            (ESCROW_EVENT, symbol_short!("release")),
            (task_id, worker, net_amount),
        );

        if fee_amount > 0 {
            if let Some(treasury) = treasury_opt {
                token_client.transfer(&vault, &treasury, &fee_amount);
                env.events()
                    .publish((FEE_EVENT, symbol_short!("route")), (treasury, fee_amount));
            }
        }

        Ok(())
    }

    /// Refund locked escrow tokens back to the client if the deadline expires without valid proof.
    pub fn refund_task_escrow(env: Env, task_id: Symbol) -> Result<(), Error> {
        let key = DataKey::Escrow(task_id.clone());
        let mut escrow: TaskEscrow = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(Error::EscrowNotFound)?;

        if escrow.status != EscrowStatus::Locked {
            return Err(Error::EscrowAlreadySettled);
        }
        if env.ledger().timestamp() <= escrow.deadline {
            return Err(Error::EscrowNotExpired);
        }

        escrow.client.require_auth();

        escrow.status = EscrowStatus::Refunded;
        env.storage().persistent().set(&key, &escrow);

        let token_addr = Self::require_token(&env)?;
        let token_client = token::Client::new(&env, &token_addr);
        let vault = env.current_contract_address();

        token_client.transfer(&vault, &escrow.client, &escrow.amount_stroops);

        env.events().publish(
            (ESCROW_EVENT, symbol_short!("refund")),
            (task_id, escrow.client, escrow.amount_stroops),
        );

        Ok(())
    }

    /// Fetch Proof-of-Task escrow record
    pub fn get_task_escrow(env: Env, task_id: Symbol) -> Option<TaskEscrow> {
        let key = DataKey::Escrow(task_id);
        env.storage().persistent().get(&key)
    }
}

#[cfg(test)]
mod test;
