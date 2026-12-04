import { expect } from "chai";
import { ethers } from "hardhat";
import type { Signer } from "ethers";

const ZERO_HASH = ethers.ZeroHash;
const MAX_UINT = ethers.MaxUint256;

const GRANT_TYPES = {
  Grant: [
    { name: "fund", type: "address" },
    { name: "nonprofit", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "grantId", type: "bytes32" },
    { name: "memoHash", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
};

describe("Haawi contracts", () => {
  let token: any;
  let registry: any;
  let factory: any;
  let fund: any;
  let fundAddress: string;

  let deployer: Signer;
  let donor: Signer;
  let nonprofit: Signer;
  let payout: Signer;
  let relayer: Signer;
  let other: Signer;

  const metadataHash = ethers.keccak256(ethers.toUtf8Bytes("nonprofit-metadata"));
  const metadataURI = "data:application/json;base64,e30=";

  beforeEach(async () => {
    [deployer, donor, nonprofit, payout, relayer, other] = await ethers.getSigners();

    const Token = await ethers.getContractFactory("MockUSD8");
    token = await Token.deploy();
    await token.waitForDeployment();

    const Registry = await ethers.getContractFactory("NonprofitRegistry");
    registry = await Registry.deploy();
    await registry.waitForDeployment();

    const Factory = await ethers.getContractFactory("GivingFundFactory");
    factory = await Factory.deploy(await token.getAddress(), await registry.getAddress());
    await factory.waitForDeployment();

    await registry
      .connect(nonprofit)
      .register(await payout.getAddress(), metadataHash, metadataURI);

    await factory.connect(donor).createFund("Donor fund");
    fundAddress = (await factory.fundsOf(await donor.getAddress()))[0];
    fund = await ethers.getContractAt("GivingFund", fundAddress);

    await token.mint(await donor.getAddress(), 1_000_000_000n);
    await token.connect(donor).approve(fundAddress, MAX_UINT);
  });

  describe("NonprofitRegistry", () => {
    it("registers a nonprofit and exposes its payout", async () => {
      const record = await registry.get(await nonprofit.getAddress());
      expect(record.admin).to.equal(await nonprofit.getAddress());
      expect(record.payout).to.equal(await payout.getAddress());
      expect(record.active).to.equal(true);
      expect(await registry.isActive(await nonprofit.getAddress())).to.equal(true);
      expect(await registry.payoutOf(await nonprofit.getAddress())).to.equal(
        await payout.getAddress()
      );
      expect(await registry.count()).to.equal(1n);
    });

    it("rejects duplicate registration", async () => {
      await expect(
        registry
          .connect(nonprofit)
          .register(await payout.getAddress(), metadataHash, metadataURI)
      ).to.be.revertedWithCustomError(registry, "AlreadyRegistered");
    });

    it("lets only the admin update or deactivate", async () => {
      await expect(
        registry
          .connect(other)
          .update(await payout.getAddress(), metadataHash, metadataURI)
      ).to.be.revertedWithCustomError(registry, "NotRegistered");

      await expect(
        registry.connect(nonprofit).setActive(false)
      ).to.emit(registry, "NonprofitStatusChanged").withArgs(await nonprofit.getAddress(), false);
      expect(await registry.isActive(await nonprofit.getAddress())).to.equal(false);
    });
  });

  describe("GivingFund", () => {
    it("deposits and withdraws before a grant", async () => {
      await expect(fund.connect(donor).deposit(500_000n))
        .to.emit(fund, "Deposited")
        .withArgs(await donor.getAddress(), 500_000n);

      expect(await fund.balance()).to.equal(500_000n);
      expect(await fund.totalDeposited()).to.equal(500_000n);

      await expect(fund.connect(donor).withdraw(200_000n))
        .to.emit(fund, "Withdrawn")
        .withArgs(await donor.getAddress(), 200_000n);

      expect(await fund.balance()).to.equal(300_000n);
    });

    it("sends a grant to the nonprofit payout address", async () => {
      const amount = 250_000n;
      const grantId = ethers.hexlify(ethers.randomBytes(32));
      const memoHash = ethers.keccak256(ethers.toUtf8Bytes("clean water"));

      await fund.connect(donor).deposit(amount);

      await expect(
        fund.connect(donor).grant(await nonprofit.getAddress(), amount, grantId, memoHash)
      )
        .to.emit(fund, "GrantPaid")
        .withArgs(
          grantId,
          await donor.getAddress(),
          await nonprofit.getAddress(),
          await payout.getAddress(),
          amount,
          memoHash
        );

      expect(await token.balanceOf(await payout.getAddress())).to.equal(amount);
      expect(await fund.balance()).to.equal(0n);
      expect(await fund.totalGranted()).to.equal(amount);
      expect(await fund.executed(grantId)).to.equal(true);
    });

    it("rejects duplicate grant ids, inactive nonprofits and non-advisors", async () => {
      const grantId = ethers.hexlify(ethers.randomBytes(32));
      await fund.connect(donor).deposit(100_000n);

      await fund.connect(donor).grant(await nonprofit.getAddress(), 1_000n, grantId, ZERO_HASH);
      await expect(
        fund.connect(donor).grant(await nonprofit.getAddress(), 1_000n, grantId, ZERO_HASH)
      ).to.be.revertedWithCustomError(fund, "GrantAlreadyExecuted");

      await registry.connect(nonprofit).setActive(false);
      await expect(
        fund
          .connect(donor)
          .grant(await nonprofit.getAddress(), 1_000n, ethers.hexlify(ethers.randomBytes(32)), ZERO_HASH)
      ).to.be.revertedWithCustomError(fund, "NonprofitInactive");

      await expect(
        fund
          .connect(other)
          .grant(await nonprofit.getAddress(), 1_000n, ethers.hexlify(ethers.randomBytes(32)), ZERO_HASH)
      ).to.be.revertedWithCustomError(fund, "NotAdvisor");
    });

    it("executes a signed grant from any relayer", async () => {
      const amount = 125_000n;
      const grantId = ethers.hexlify(ethers.randomBytes(32));
      const memoHash = ethers.keccak256(ethers.toUtf8Bytes("signed grant"));
      await fund.connect(donor).deposit(amount);

      const nonce = await fund.nonces(await donor.getAddress());
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
      const network = await ethers.provider.getNetwork();
      const domain = {
        name: "Haawi Giving Fund",
        version: "1",
        chainId: network.chainId,
        verifyingContract: fundAddress,
      };
      const value = {
        fund: fundAddress,
        nonprofit: await nonprofit.getAddress(),
        amount,
        grantId,
        memoHash,
        nonce,
        deadline,
      };

      const signature = await donor.signTypedData(domain, GRANT_TYPES, value);
      const { v, r, s } = ethers.Signature.from(signature);

      await expect(
        fund
          .connect(relayer)
          .grantBySig(
            value.nonprofit,
            amount,
            grantId,
            memoHash,
            deadline,
            v,
            r,
            s
          )
      )
        .to.emit(fund, "GrantPaid")
        .withArgs(
          grantId,
          await donor.getAddress(),
          value.nonprofit,
          await payout.getAddress(),
          amount,
          memoHash
        );

      expect(await fund.nonces(await donor.getAddress())).to.equal(nonce + 1n);
      expect(await token.balanceOf(await payout.getAddress())).to.equal(amount);
    });

    it("rejects expired and wrong-signer authorizations", async () => {
      const grantId = ethers.hexlify(ethers.randomBytes(32));
      await fund.connect(donor).deposit(10_000n);

      const nonce = await fund.nonces(await donor.getAddress());
      const network = await ethers.provider.getNetwork();
      const domain = {
        name: "Haawi Giving Fund",
        version: "1",
        chainId: network.chainId,
        verifyingContract: fundAddress,
      };
      const base = {
        fund: fundAddress,
        nonprofit: await nonprofit.getAddress(),
        amount: 1_000n,
        grantId,
        memoHash: ZERO_HASH,
        nonce,
      };

      const expired = BigInt(Math.floor(Date.now() / 1000) - 1);
      const expiredSig = await donor.signTypedData(domain, GRANT_TYPES, {
        ...base,
        deadline: expired,
      });
      const expiredParts = ethers.Signature.from(expiredSig);
      await expect(
        fund
          .connect(relayer)
          .grantBySig(
            base.nonprofit,
            base.amount,
            grantId,
            ZERO_HASH,
            expired,
            expiredParts.v,
            expiredParts.r,
            expiredParts.s
          )
      ).to.be.revertedWithCustomError(fund, "Expired");

      const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
      const wrongSig = await other.signTypedData(domain, GRANT_TYPES, {
        ...base,
        deadline,
      });
      const wrongParts = ethers.Signature.from(wrongSig);
      await expect(
        fund
          .connect(relayer)
          .grantBySig(
            base.nonprofit,
            base.amount,
            grantId,
            ZERO_HASH,
            deadline,
            wrongParts.v,
            wrongParts.r,
            wrongParts.s
          )
      ).to.be.revertedWithCustomError(fund, "InvalidSignature");
    });

    it("pulls a deposit with an EIP-3009 authorization", async () => {
      const amount = 75_000n;
      await token.mint(await donor.getAddress(), amount);
      const authNonce = ethers.hexlify(ethers.randomBytes(32));

      await fund
        .connect(relayer)
        .depositWithAuthorization(
          await donor.getAddress(),
          amount,
          0,
          MAX_UINT,
          authNonce,
          0,
          ZERO_HASH,
          ZERO_HASH
        );

      expect(await fund.balance()).to.equal(amount);
    });
  });

  describe("GivingFundFactory", () => {
    it("tracks funds by advisor", async () => {
      expect(await factory.isFund(fundAddress)).to.equal(true);
      expect(await factory.fundCount(await donor.getAddress())).to.equal(1n);

      await factory.connect(donor).createFund("Second fund");
      expect(await factory.fundCount(await donor.getAddress())).to.equal(2n);
    });
  });
});
