"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Kind = "work" | "payment" | "advance";
type Transaction = {
  id: string;
  kind: Kind;
  description: string;
  amount: string;
  date: string;
  createdAt: string;
};

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

export default function Home() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [hourlyRate, setHourlyRate] = useState("75");
  const [command, setCommand] = useState("");
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [message, setMessage] = useState(
    "Welcome! Tell me about your work or payment."
  );

  const loadTransactions = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/transactions`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Could not load records");
      const data = (await response.json()) as Transaction[];
      setTransactions(data);
      setApiError("");
    } catch {
      setApiError("Backend unavailable. Check that Docker services are running.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
    const savedRate = localStorage.getItem("shram-sathi-hourly-rate");
    if (savedRate) setHourlyRate(savedRate);
  }, [loadTransactions]);

  useEffect(() => {
    localStorage.setItem("shram-sathi-hourly-rate", hourlyRate);
  }, [hourlyRate]);

  const totals = useMemo(() => {
    const sum = (kind: Kind) =>
      transactions
        .filter((item) => item.kind === kind)
        .reduce((total, item) => total + Number(item.amount), 0);
    const earned = sum("work");
    const payments = sum("payment");
    const advances = sum("advance");
    return {
      earned,
      payments,
      advances,
      received: payments + advances,
      pending: earned - payments - advances,
      workDays: new Set(
        transactions.filter((item) => item.kind === "work").map((item) => item.date)
      ).size,
    };
  }, [transactions]);

  async function saveTransaction(
    kind: Kind,
    description: string,
    amount: number
  ) {
    const payload = {
      kind,
      description,
      amount: amount.toFixed(2),
      transaction_date: new Date().toLocaleDateString("en-CA"),
    };

    try {
      const response = await fetch(`${API}/api/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const detail = await response.text();
        throw new Error(detail || "Could not save record");
      }
      await loadTransactions();
      setMessage("Your record has been saved successfully.");
      setCommand("");
    } catch {
      setMessage("Could not save the record. Check your connection and try again.");
    }
  }

  function processCommand(rawCommand: string) {
    const text = rawCommand.toLowerCase().trim();
    if (!text) return;

    if (text.includes("balance") || text.includes("pending")) {
      setMessage(
        `Your current pending balance is ${money(totals.pending)}. Earned: ${money(totals.earned)}. Payments: ${money(totals.payments)}. Advances: ${money(totals.advances)}.`
      );
      return;
    }

    const hoursMatch = text.match(/(\d+(?:\.\d+)?)\s*hours?/);
    if (text.includes("work") || text.includes("worked")) {
      if (!hoursMatch) {
        setMessage("How many hours did you work? For example: I worked 8 hours.");
        return;
      }
      const hours = Number(hoursMatch[1]);
      const rate = Number(hourlyRate);
      if (!Number.isFinite(rate) || rate <= 0) {
        setMessage("Please enter a valid hourly wage rate first.");
        return;
      }
      const amount = Math.round(hours * rate * 100) / 100;
      if (!window.confirm(
        `You worked ${hours} hours at ${money(rate)} per hour. Earnings: ${money(amount)}. Save this record?`
      )) {
        setMessage("Record not saved.");
        return;
      }
      void saveTransaction("work", `${hours} hours of work`, amount);
      return;
    }

    const amountMatch = text.match(
      /(?:₹|rs\.?|rupees?)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(?:rupees?|rs\.?)/
    );
    if (!amountMatch) {
      setMessage("I couldn't find an amount. Try: I received 500 rupees.");
      return;
    }
    const amount = Number((amountMatch[1] || amountMatch[2]).replace(/,/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage("Please provide a valid amount.");
      return;
    }

    const isAdvance = text.includes("advance");
    const kind: Kind = isAdvance ? "advance" : "payment";
    const description = isAdvance ? "Advance received" : "Payment received";
    if (!window.confirm(`Save ${description.toLowerCase()} of ${money(amount)}?`)) {
      setMessage("Record not saved.");
      return;
    }
    void saveTransaction(kind, description, amount);
  }

  function startListening() {
    const browser = window as typeof window & {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const SpeechRecognition =
      browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessage("Speech recognition is unavailable here. Please type your command.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onstart = () => setListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setCommand(transcript);
      processCommand(transcript);
    };
    recognition.onerror = () => setMessage("I couldn't hear you clearly. Please try again.");
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-[#174EA6] px-5 py-5 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">ShramSathi</h1>
            <p className="text-sm text-blue-100">Your Work. Your Wages. Your Voice.</p>
          </div>
          <span className="rounded-full bg-white/15 px-4 py-2 text-sm">English</span>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-8">
        <section className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-blue-700">
            Your personal work ledger
          </p>
          <h2 className="text-3xl font-bold tracking-tight">Your work, your records.</h2>
          <p className="mt-2 text-lg text-slate-600">
            Record work and payments with your voice or by typing.
          </p>
        </section>

        {apiError && (
          <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            {apiError}
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Total earned", value: totals.earned, color: "text-[#174EA6]" },
            { label: "Payments received", value: totals.payments, color: "text-green-700" },
            { label: "Advances received", value: totals.advances, color: "text-violet-700" },
            { label: "Pending wages", value: totals.pending, color: "text-orange-600" },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className={`mt-2 text-3xl font-bold ${item.color}`}>{money(item.value)}</p>
            </div>
          ))}
        </section>

        <section className="mb-8 grid gap-4 lg:grid-cols-[1fr_2fr]">
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <h3 className="text-lg font-bold">Your wage rate</h3>
            <p className="mt-1 text-sm text-slate-500">Used to estimate earnings from work hours.</p>
            <label htmlFor="rate" className="mt-4 block text-sm font-medium">Hourly rate (₹)</label>
            <input
              id="rate"
              type="number"
              min="0.01"
              step="0.01"
              value={hourlyRate}
              onChange={(event) => setHourlyRate(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-lg"
            />
            <p className="mt-2 text-xs text-slate-500">Sample starting rate: ₹75/hour. Change it to your agreed rate.</p>
          </div>

          <div className="rounded-2xl bg-[#EAF3FF] p-6 text-center">
            <h3 className="text-xl font-bold">Talk to ShramSathi</h3>
            <p className="mt-2 text-slate-600">
              Try: “I worked 8 hours”, “I received 500 rupees”, or “I received an advance of 2000 rupees”.
            </p>
            <button
              onClick={startListening}
              className={`mx-auto mt-5 flex h-24 w-24 items-center justify-center rounded-full text-4xl text-white shadow-lg transition ${listening ? "animate-pulse bg-red-600" : "bg-[#174EA6] hover:bg-blue-900"}`}
              aria-label="Start voice recording"
            >
              🎙️
            </button>
            <p className="mt-3 font-semibold">{listening ? "Listening..." : "Tap to speak"}</p>
            <div className="mx-auto mt-5 flex max-w-xl gap-2">
              <input
                value={command}
                onChange={(event) => setCommand(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") processCommand(command);
                }}
                placeholder="Type your command..."
                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3"
              />
              <button
                onClick={() => processCommand(command)}
                className="rounded-xl bg-[#174EA6] px-5 py-3 font-semibold text-white hover:bg-blue-900"
              >
                Submit
              </button>
            </div>
            <p role="status" className="mt-4 text-sm font-medium text-blue-950">{message}</p>
          </div>
        </section>

        <section className="mb-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <p className="text-sm text-slate-500">Total received (payments + advances)</p>
            <p className="mt-1 text-2xl font-bold text-green-700">{money(totals.received)}</p>
          </div>
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <p className="text-sm text-slate-500">Recorded work days</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{totals.workDays}</p>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xl font-bold">Transaction history</h3>
            <span className="text-sm text-slate-500">{transactions.length} records</span>
          </div>
          {loading ? (
            <p className="py-8 text-center text-slate-500">Loading records…</p>
          ) : transactions.length === 0 ? (
            <p className="py-8 text-center text-slate-500">No records yet. Start by recording your work.</p>
          ) : (
            <div className="space-y-3">
              {transactions.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4">
                  <div>
                    <p className="font-semibold">{item.description}</p>
                    <p className="text-sm text-slate-500">{item.date}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{money(Number(item.amount))}</p>
                    <p className="text-xs capitalize text-slate-500">{item.kind}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="py-8 text-center text-sm text-slate-500">
          ShramSathi · Your Work. Your Wages. Your Voice.
        </footer>
      </div>
    </main>
  );
}
