import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatDistanceToNow, shortAddr, formatUSDC } from "./utils";
import { parseEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "flag", type: "function", stateMutability: "payable", inputs: [{ name: "claim", type: "string" }, { name: "evidence", type: "string" }, { name: "deadlineHours", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "challenge", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "resolve", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "upheld", type: "bool" }], outputs: [] },
  { name: "getFlag", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "flagger", type: "address" }, { name: "claim", type: "string" }, { name: "evidence", type: "string" }, { name: "stakeFor", type: "uint256" }, { name: "stakeAgainst", type: "uint256" }, { name: "deadline", type: "uint256" }, { name: "outcome", type: "uint8" }, { name: "createdAt", type: "uint256" }, { name: "challengerCount", type: "uint256" }] },
  { name: "myStakeInChallenge", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "getMyFlagIds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "getMyChallengeIds", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { name: "totalFlags", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#f97316";
const OUTCOME = ["Open", "Upheld", "Rejected"];
const OUTCOME_COLORS = ["#38bdf8", "#4ade80", "#ef4444"];

function FlagCard({ id, address, onRefetch }: { id: number; address?: string; onRefetch: () => void }) {
  const { data: flagData } = useReadContract({ address: ADDR, abi: ABI, functionName: "getFlag", args: [BigInt(id)] });
  const { writeContract, isPending } = useWriteContract();
  const [challengeStake, setChallengeStake] = useState("0.001");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => { if (isSuccess) onRefetch(); }, [isSuccess]);
  if (!flagData) return <div style={{ background: "#1e293b", borderRadius: 10, padding: 14, marginBottom: 8, color: "#475569", fontSize: 13 }}>Loading #{id}...</div>;
  const [flagger, claim, evidence, stakeFor, stakeAgainst, deadline, outcome, , challengerCount] = flagData as any;
  const now = Math.floor(Date.now() / 1000);
  const isExpired = now > Number(deadline);
  const isFlagger = address && flagger.toLowerCase() === address.toLowerCase();
  return (
    <div style={{ background: "#1e293b", borderRadius: 10, padding: "14px 16px", marginBottom: 10, borderLeft: `3px solid ${OUTCOME_COLORS[outcome]}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 11, color: OUTCOME_COLORS[outcome], fontWeight: 600 }}>🚩 {OUTCOME[outcome]}</span>
        <div style={{ fontSize: 11, color: "#475569" }}>#{id} • {isExpired ? `Expired ${formatDistanceToNow(Number(deadline))}` : `Expires ${formatDistanceToNow(Number(deadline))}`}</div>
      </div>
      <div style={{ fontWeight: 600, color: "#e2e8f0", fontSize: 14, marginBottom: 6 }}>{claim}</div>
      {evidence && <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>Evidence: {evidence}</div>}
      <div style={{ display: "flex", gap: 16, fontSize: 12, marginBottom: 10 }}>
        <div><span style={{ color: "#64748b" }}>For: </span><span style={{ color: "#4ade80", fontWeight: 600 }}>{formatUSDC(stakeFor)} USDC</span></div>
        <div><span style={{ color: "#64748b" }}>Against: </span><span style={{ color: "#ef4444", fontWeight: 600 }}>{formatUSDC(stakeAgainst)} USDC</span></div>
        <div><span style={{ color: "#64748b" }}>Challengers: </span><span style={{ color: "#94a3b8" }}>{challengerCount.toString()}</span></div>
      </div>
      <div style={{ fontSize: 11, color: "#475569", marginBottom: 10 }}>By {shortAddr(flagger)}</div>
      {outcome === 0 && !isExpired && address && !isFlagger && (
        <div style={{ display: "flex", gap: 8 }}>
          <input value={challengeStake} onChange={e => setChallengeStake(e.target.value)} type="number" step="0.001" placeholder="USDC stake" style={{ flex: 1, background: "#0f172a", border: "1px solid #334155", borderRadius: 6, padding: "6px 10px", color: "#e2e8f0", fontSize: 12 }} />
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "challenge", args: [BigInt(id)], value: parseEther(challengeStake) }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "6px 14px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
            {isPending ? "..." : "Challenge"}
          </button>
        </div>
      )}
      {isFlagger && outcome === 0 && isExpired && (
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "resolve", args: [BigInt(id), true] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "6px 14px", background: "#4ade80", color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>Resolve: Upheld</button>
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "resolve", args: [BigInt(id), false] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "6px 14px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>Resolve: Rejected</button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"browse" | "create" | "mine">("browse");
  const [claim, setClaim] = useState("");
  const [evidence, setEvidence] = useState("");
  const [stake, setStake] = useState("0.001");
  const [hours, setHours] = useState(24);
  const [browseId, setBrowseId] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: totalData, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalFlags" });
  const { data: myFlagIds, refetch: refetchMy } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyFlagIds", query: { enabled: !!address } });
  const { data: myChallengeIds } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyChallengeIds", query: { enabled: !!address } });

  useEffect(() => { if (isSuccess) { refetch(); refetchMy(); setClaim(""); setEvidence(""); setTxHash(undefined); setTab("browse"); } }, [isSuccess]);

  function doFlag() {
    writeContract({ address: ADDR, abi: ABI, functionName: "flag", args: [claim, evidence, BigInt(hours)], value: parseEther(stake) }, { onSuccess: h => setTxHash(h) });
  }

  const total = Number(totalData ?? 0);
  const recentIds = Array.from({ length: Math.min(total, 10) }, (_, i) => total - 1 - i).filter(i => i >= 0);
  const myIds = (myFlagIds as bigint[]) ?? [];
  const challengeIds = (myChallengeIds as bigint[]) ?? [];

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>🚩 StakeFlag</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{total} flags raised</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {(["browse", "create", "mine"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: tab === t ? "#fff" : "#94a3b8", fontWeight: 600, fontSize: 13, textTransform: "capitalize" }}>
              {t === "browse" ? "All Flags" : t === "create" ? "Raise Flag" : "My Activity"}
            </button>
          ))}
        </div>

        {tab === "browse" && (
          <div>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input value={browseId} onChange={e => setBrowseId(e.target.value)} placeholder="Jump to flag ID..." type="number" style={{ flex: 1, background: "#1e293b", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px", color: "#e2e8f0", fontSize: 13 }} />
            </div>
            {browseId ? (
              <FlagCard id={Number(browseId)} address={address} onRefetch={refetch} />
            ) : (
              recentIds.map(id => <FlagCard key={id} id={id} address={address} onRefetch={refetch} />)
            )}
          </div>
        )}

        {tab === "mine" && (
          <div>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet first</div> : (
              <>
                {myIds.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8 }}>Your flags</div>
                    {myIds.map(id => <FlagCard key={id.toString()} id={Number(id)} address={address} onRefetch={refetchMy} />)}
                  </div>
                )}
                {challengeIds.length > 0 && (
                  <div>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8 }}>Your challenges</div>
                    {challengeIds.map(id => <FlagCard key={id.toString()} id={Number(id)} address={address} onRefetch={refetchMy} />)}
                  </div>
                )}
                {myIds.length === 0 && challengeIds.length === 0 && (
                  <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>No flags or challenges yet</div>
                )}
              </>
            )}
          </div>
        )}

        {tab === "create" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 24 }}>Connect wallet first</div> : (
              <>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Claim (what are you flagging?)</div>
                  <textarea value={claim} onChange={e => setClaim(e.target.value)} placeholder="e.g. This project has misled investors about..." rows={3} style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, resize: "vertical", boxSizing: "border-box" }} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Evidence / source</div>
                  <input value={evidence} onChange={e => setEvidence(e.target.value)} placeholder="Link, tx hash, or description of evidence" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                </div>
                <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Your stake (USDC)</div>
                    <input value={stake} onChange={e => setStake(e.target.value)} type="number" step="0.001" min="0.001" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Deadline: <span style={{ color: ACCENT }}>{hours}h</span></div>
                    <input type="range" min={1} max={168} value={hours} onChange={e => setHours(Number(e.target.value))} style={{ width: "100%", accentColor: ACCENT, marginTop: 12 }} />
                  </div>
                </div>
                <div style={{ background: "#0f172a", borderRadius: 8, padding: "10px 12px", marginBottom: 16, fontSize: 12, color: "#64748b" }}>
                  ⚠️ If your flag is upheld, you win all challenger stakes. If rejected, challengers share your stake proportionally.
                </div>
                <button onClick={doFlag} disabled={!claim || !stake || isPending} style={{ width: "100%", padding: 12, background: claim && stake ? ACCENT : "#334155", color: "#fff", border: "none", borderRadius: 8, cursor: claim && stake ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Flagging..." : isSuccess ? "✅ Flagged!" : `🚩 Raise Flag — ${stake} USDC stake`}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
