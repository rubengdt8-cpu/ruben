import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Home, Dumbbell, ListChecks, History, Play, Pause, Plus, Minus,
  Check, Trash2, ChevronRight, Flame, Trophy, X, TrendingUp, Calendar,
  Loader2, Sparkles, LogOut, Scale, Ruler, AlertCircle, Wand2, Zap, HeartPulse, Wind,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  auth, db, googleProvider, appleProvider,
  signInWithPopup, signOut, onAuthStateChanged, doc, getDoc, setDoc,
} from "./firebase.js";

// ---------- Static data ----------
const EXERCISE_LIBRARY = {
  Pecho: ["Press banca", "Press inclinado mancuernas", "Aperturas", "Fondos en paralelas"],
  Espalda: ["Dominadas", "Remo con barra", "Jalón al pecho", "Remo con mancuerna"],
  Piernas: ["Sentadilla", "Peso muerto", "Prensa", "Zancadas", "Extensión de cuádriceps", "Curl femoral"],
  Hombros: ["Press militar", "Elevaciones laterales", "Pájaros"],
  Brazos: ["Curl bíceps barra", "Curl martillo", "Press francés", "Fondos tríceps en banco"],
  Core: ["Plancha", "Crunch en polea", "Elevación de piernas"],
};
const ALL_EXERCISE_NAMES = Object.values(EXERCISE_LIBRARY).flat();

const DEFAULT_ROUTINES = [
  { id: "r-push", name: "Empuje (Push)", exercises: ["Press banca", "Press militar", "Fondos en paralelas", "Press francés"] },
  { id: "r-pull", name: "Tirón (Pull)", exercises: ["Dominadas", "Remo con barra", "Curl bíceps barra", "Pájaros"] },
  { id: "r-legs", name: "Piernas (Legs)", exercises: ["Sentadilla", "Peso muerto", "Prensa", "Extensión de cuádriceps"] },
];

const GOALS = [
  { key: "musculo", label: "Ganar músculo", icon: Dumbbell, color: "#FF5A36" },
  { key: "grasa", label: "Perder grasa", icon: Flame, color: "#F2994A" },
  { key: "forma", label: "Mantenerme en forma", icon: HeartPulse, color: "#3ECF8E" },
  { key: "fuerza", label: "Ganar fuerza", icon: Zap, color: "#5B7FA6" },
  { key: "resistencia", label: "Resistencia", icon: Wind, color: "#9B7FE0" },
];
const goalInfo = (key) => GOALS.find((g) => g.key === key) || GOALS[0];
const goalsInfo = (keys) => (keys && keys.length ? keys.map(goalInfo) : [GOALS[0]]);
const GENDERS = [{ key: "hombre", label: "Hombre" }, { key: "mujer", label: "Mujer" }, { key: "otro", label: "Otro" }];

const PLATE_SIZES = [25, 20, 15, 10, 5, 2.5, 1.25];
const PLATE_COLORS = { 25: "#FF5A36", 20: "#F2F0EB", 15: "#3ECF8E", 10: "#5B7FA6", 5: "#F2F0EB", 2.5: "#9B9BA3", 1.25: "#9B9BA3" };
const BAR_WEIGHT = 20;

function platesPerSide(totalWeight) {
  let remaining = Math.max(0, (totalWeight - BAR_WEIGHT) / 2);
  const plates = [];
  for (const size of PLATE_SIZES) { while (remaining >= size - 0.01) { plates.push(size); remaining -= size; } }
  return plates;
}
function uid() { return Math.random().toString(36).slice(2, 10); }
function formatDate(iso) { return new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" }); }
function todayISO() { return new Date().toISOString(); }

// ---------- Firestore helpers ----------
// Todo el perfil, rutinas e historial de un usuario viven en un único
// documento: users/{uid}. Es la forma más simple para una app personal.
async function loadUserDoc(uid_) {
  const snap = await getDoc(doc(db, "users", uid_));
  return snap.exists() ? snap.data() : null;
}
async function saveUserDoc(uid_, data) {
  await setDoc(doc(db, "users", uid_), data, { merge: true });
}

// ---------- Barbell visual ----------
function BarbellVisual({ weight }) {
  const plates = platesPerSide(weight);
  const plateWidth = (size) => 6 + size * 1.1;
  const plateHeight = (size) => 30 + size * 2.2;
  return (
    <div className="flex items-center justify-center py-3 select-none" style={{ minHeight: 70 }}>
      <div className="flex items-center">
        {[...plates].reverse().map((size, i) => (
          <div key={`l-${i}`} style={{ width: plateWidth(size), height: plateHeight(size), background: PLATE_COLORS[size], marginRight: 2, borderRadius: 3, border: "1px solid rgba(0,0,0,0.35)" }} />
        ))}
        <div style={{ width: 90, height: 10, background: "#5B5F66", borderRadius: 2 }} />
        {plates.map((size, i) => (
          <div key={`r-${i}`} style={{ width: plateWidth(size), height: plateHeight(size), background: PLATE_COLORS[size], marginLeft: 2, borderRadius: 3, border: "1px solid rgba(0,0,0,0.35)" }} />
        ))}
      </div>
    </div>
  );
}

// ---------- Rest timer ----------
function RestTimer({ seconds, onClose }) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(true);
  const total = useRef(seconds);
  useEffect(() => { setRemaining(seconds); total.current = seconds; }, [seconds]);
  useEffect(() => {
    if (!running || remaining <= 0) return;
    const t = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, [running, remaining]);
  const pct = total.current > 0 ? remaining / total.current : 0;
  const circumference = 2 * Math.PI * 54;
  const offset = circumference * (1 - pct);
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6" style={{ background: "rgba(10,10,12,0.82)" }}>
      <div className="w-full max-w-xs rounded-2xl p-6 flex flex-col items-center" style={{ background: "#1F2024", border: "1px solid #2E3036" }}>
        <p className="text-xs tracking-[0.2em] uppercase mb-4" style={{ color: "#9B9BA3" }}>Descanso</p>
        <div className="relative" style={{ width: 140, height: 140 }}>
          <svg width="140" height="140" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="54" fill="none" stroke="#2E3036" strokeWidth="8" />
            <circle cx="60" cy="60" r="54" fill="none" stroke="#FF5A36" strokeWidth="8" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" transform="rotate(-90 60 60)" style={{ transition: "stroke-dashoffset 1s linear" }} />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 32, color: "#F2F0EB", fontWeight: 600 }}>{mm}:{ss}</span>
          </div>
        </div>
        <div className="flex items-center gap-3 mt-5">
          <button onClick={() => { setRemaining((r) => Math.max(0, r - 15)); total.current = Math.max(0, total.current - 15); }} className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#26282E", color: "#F2F0EB" }}><Minus size={16} /></button>
          <button onClick={() => setRunning((r) => !r)} className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: "#FF5A36", color: "#16161A" }}>{running ? <Pause size={22} /> : <Play size={22} />}</button>
          <button onClick={() => { setRemaining((r) => r + 15); total.current += 15; }} className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#26282E", color: "#F2F0EB" }}><Plus size={16} /></button>
        </div>
        <button onClick={onClose} className="mt-6 text-sm" style={{ color: "#9B9BA3" }}>Saltar descanso</button>
      </div>
    </div>
  );
}

function Field({ icon: Icon, placeholder, value, onChange, type = "text" }) {
  return (
    <div className="flex items-center gap-2 rounded-lg px-3" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}>
      <Icon size={15} color="#7A7B82" />
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="flex-1 py-2.5 bg-transparent outline-none" style={{ color: "#F2F0EB", fontSize: 14 }} />
    </div>
  );
}

// ================= LOGIN (Google / Apple reales) =================
function LoginScreen() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  async function handleGoogle() {
    setError(""); setBusy("google");
    try { await signInWithPopup(auth, googleProvider); }
    catch (e) { setError("No se pudo iniciar sesión con Google. " + (e.message || "")); }
    setBusy("");
  }
  async function handleApple() {
    setError(""); setBusy("apple");
    try { await signInWithPopup(auth, appleProvider); }
    catch (e) { setError("No se pudo iniciar sesión con Apple. Recuerda activarlo en Firebase con una cuenta de Apple Developer. " + (e.message || "")); }
    setBusy("");
  }

  return (
    <div style={{ background: "#16161A", minHeight: "100vh", color: "#F2F0EB" }} className="w-full flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-10">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3" style={{ background: "linear-gradient(135deg, #FF5A36, #C7371E)" }}>
            <Dumbbell size={26} color="#16161A" />
          </div>
          <h1 style={{ fontFamily: "'Oswald', sans-serif", fontWeight: 700, letterSpacing: "0.03em", fontSize: 26, textTransform: "uppercase" }}>
            Gym<span style={{ color: "#FF5A36" }}>Track</span>
          </h1>
          <p style={{ color: "#9B9BA3", fontSize: 12.5, marginTop: 4 }}>Entra con tu cuenta para empezar</p>
        </div>

        <div className="flex flex-col gap-3">
          <button onClick={handleGoogle} disabled={busy !== ""} className="w-full rounded-lg py-3 flex items-center justify-center gap-2.5" style={{ background: "#F2F0EB", color: "#16161A", fontWeight: 700, fontSize: 14, opacity: busy && busy !== "google" ? 0.5 : 1 }}>
            {busy === "google" ? <Loader2 size={16} className="animate-spin" /> : <GoogleG />}
            Continuar con Google
          </button>
          <button onClick={handleApple} disabled={busy !== ""} className="w-full rounded-lg py-3 flex items-center justify-center gap-2.5" style={{ background: "#000", color: "#fff", fontWeight: 700, fontSize: 14, border: "1px solid #2A2C32", opacity: busy && busy !== "apple" ? 0.5 : 1 }}>
            {busy === "apple" ? <Loader2 size={16} className="animate-spin" /> : <AppleLogo />} Continuar con Apple
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg mt-4" style={{ background: "rgba(255,90,54,0.12)", color: "#FF8A6B", fontSize: 12 }}>
            <AlertCircle size={14} className="mt-0.5 flex-shrink-0" /> {error}
          </div>
        )}

        <p style={{ color: "#5B5D63", fontSize: 10.5, marginTop: 20, textAlign: "center", lineHeight: 1.4 }}>
          El inicio de sesión lo gestiona Firebase Authentication directamente con Google/Apple. Nunca vemos tu contraseña.
        </p>
      </div>
    </div>
  );
}
function GoogleG() {
  return (
    <svg width="17" height="17" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.4 5.4 2.5 13.2l7.9 6.2C12.3 13.1 17.6 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.5 3-2.2 5.5-4.7 7.2l7.3 5.7c4.3-4 6.8-9.8 6.8-17.4z" />
      <path fill="#FBBC05" d="M10.4 19.4a14.6 14.6 0 0 0 0 9.2l-7.9 6.2A24 24 0 0 1 0 24c0-3.9.9-7.5 2.5-10.8l7.9 6.2z" />
      <path fill="#34A853" d="M24 48c6.4 0 11.9-2.1 15.9-5.7l-7.3-5.7c-2.1 1.4-4.9 2.3-8.6 2.3-6.4 0-11.7-3.6-13.6-8.7l-7.9 6.2C6.4 42.6 14.6 48 24 48z" />
    </svg>
  );
}
function AppleLogo() {
  return (
    <svg width="15" height="18" viewBox="0 0 384 512" fill="currentColor">
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C60.6 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/>
    </svg>
  );
}

// ================= ONBOARDING (perfil: peso, altura, sexo, objetivos) =================
function OnboardingForm({ authUser, onDone }) {
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [gender, setGender] = useState("hombre");
  const [goals, setGoals] = useState(["musculo"]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function toggleGoal(key) { setGoals((gs) => (gs.includes(key) ? gs.filter((g) => g !== key) : [...gs, key])); }

  async function save() {
    if (!weight || !height) { setError("Indica tu peso y tu altura."); return; }
    if (goals.length === 0) { setError("Elige al menos un objetivo."); return; }
    setBusy(true);
    const profile = {
      name: authUser.displayName || "Usuario",
      email: authUser.email || null,
      weight: Number(weight), height: Number(height), gender, goals,
      routines: DEFAULT_ROUTINES, history: [], createdAt: todayISO(),
    };
    await saveUserDoc(authUser.uid, profile);
    setBusy(false);
    onDone(profile);
  }

  return (
    <div style={{ background: "#16161A", minHeight: "100vh", color: "#F2F0EB" }} className="w-full flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 22, fontWeight: 600, marginBottom: 4 }}>
          Hola, {authUser.displayName?.split(" ")[0] || "campeón"}
        </h2>
        <p style={{ color: "#9B9BA3", fontSize: 12.5, marginBottom: 20 }}>Cuéntanos un poco de ti para adaptar tus rutinas.</p>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <Field icon={Scale} placeholder="Peso (kg)" type="number" value={weight} onChange={setWeight} />
          <Field icon={Ruler} placeholder="Altura (cm)" type="number" value={height} onChange={setHeight} />
        </div>

        <p style={{ color: "#9B9BA3", fontSize: 11, textTransform: "uppercase", marginBottom: 8 }}>Sexo</p>
        <div className="flex gap-2 mb-5">
          {GENDERS.map((g) => (
            <button key={g.key} onClick={() => setGender(g.key)} className="flex-1 py-1.5 rounded-full"
              style={{ background: gender === g.key ? "#F2F0EB" : "#1F2024", color: gender === g.key ? "#16161A" : "#F2F0EB", fontSize: 12.5, fontWeight: gender === g.key ? 700 : 400, border: "1px solid " + (gender === g.key ? "#F2F0EB" : "#2A2C32") }}>
              {g.label}
            </button>
          ))}
        </div>

        <p style={{ color: "#9B9BA3", fontSize: 11, textTransform: "uppercase", marginBottom: 8 }}>Objetivos (uno o varios)</p>
        <div className="flex flex-wrap gap-2 mb-5">
          {GOALS.map((g) => {
            const Icon = g.icon; const active = goals.includes(g.key);
            return (
              <button key={g.key} onClick={() => toggleGoal(g.key)} className="px-3 py-1.5 rounded-full flex items-center gap-1.5"
                style={{ background: active ? g.color : "#1F2024", color: active ? "#16161A" : "#F2F0EB", fontSize: 12, fontWeight: active ? 700 : 400, border: "1px solid " + (active ? g.color : "#2A2C32") }}>
                <Icon size={13} /> {g.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg mb-4" style={{ background: "rgba(255,90,54,0.12)", color: "#FF8A6B", fontSize: 12.5 }}>
            <AlertCircle size={14} /> {error}
          </div>
        )}

        <button disabled={busy} onClick={save} className="w-full rounded-lg py-3 flex items-center justify-center gap-2" style={{ background: "#FF5A36", color: "#16161A", fontWeight: 700, fontSize: 14, opacity: busy ? 0.7 : 1 }}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : "Empezar"}
        </button>
      </div>
    </div>
  );
}

// ================= ROOT =================
export default function App() {
  const [checking, setChecking] = useState(true);
  const [authUser, setAuthUser] = useState(null);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setAuthUser(u);
      if (u) {
        const data = await loadUserDoc(u.uid);
        setProfile(data);
      } else {
        setProfile(null);
      }
      setChecking(false);
    });
    return unsub;
  }, []);

  if (checking) {
    return <div className="w-full flex items-center justify-center" style={{ background: "#16161A", minHeight: "100vh" }}><Loader2 className="animate-spin" color="#FF5A36" size={26} /></div>;
  }
  if (!authUser) return <LoginScreen />;
  if (!profile) return <OnboardingForm authUser={authUser} onDone={setProfile} />;
  return <GymTrackApp authUser={authUser} profile={profile} setProfile={setProfile} />;
}

// ================= MAIN APP =================
function GymTrackApp({ authUser, profile, setProfile }) {
  const [tab, setTab] = useState("home");
  const [activeWorkout, setActiveWorkout] = useState(null);
  const [restTimer, setRestTimer] = useState(null);
  const [prFlash, setPrFlash] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [historyExerciseFilter, setHistoryExerciseFilter] = useState(null);

  const routines = profile.routines || DEFAULT_ROUTINES;
  const history = profile.history || [];

  function patchProfile(patch) {
    const next = { ...profile, ...patch };
    setProfile(next);
    saveUserDoc(authUser.uid, patch);
  }
  const setRoutines = (updater) => patchProfile({ routines: typeof updater === "function" ? updater(routines) : updater });
  const setHistory = (updater) => patchProfile({ history: typeof updater === "function" ? updater(history) : updater });

  useEffect(() => {
    if (!prFlash) return;
    const t = setTimeout(() => setPrFlash(null), 2400);
    return () => clearTimeout(t);
  }, [prFlash]);

  const maxWeightFor = useCallback((exerciseName) => {
    let max = 0;
    history.forEach((w) => w.exercises.forEach((e) => { if (e.name === exerciseName) e.sets.forEach((s) => { if (s.done && s.weight > max) max = s.weight; }); }));
    return max;
  }, [history]);

  function startWorkout(routine) {
    setActiveWorkout({ routineName: routine ? routine.name : "Entrenamiento libre", startedAt: todayISO(), exercises: (routine ? routine.exercises : []).map((name) => ({ name, sets: [{ reps: 8, weight: 20, done: false }] })) });
    setTab("train");
  }
  function addExerciseToActive(name) { setActiveWorkout((w) => ({ ...w, exercises: [...w.exercises, { name, sets: [{ reps: 8, weight: 20, done: false }] }] })); }
  function updateSet(exIdx, setIdx, field, value) { setActiveWorkout((w) => ({ ...w, exercises: w.exercises.map((e, i) => i !== exIdx ? e : { ...e, sets: e.sets.map((s, j) => j === setIdx ? { ...s, [field]: value } : s) }) })); }
  function addSet(exIdx) { setActiveWorkout((w) => ({ ...w, exercises: w.exercises.map((e, i) => { if (i !== exIdx) return e; const last = e.sets[e.sets.length - 1]; return { ...e, sets: [...e.sets, { reps: last?.reps ?? 8, weight: last?.weight ?? 20, done: false }] }; }) })); }
  function removeSet(exIdx, setIdx) { setActiveWorkout((w) => ({ ...w, exercises: w.exercises.map((e, i) => i !== exIdx ? e : { ...e, sets: e.sets.filter((_, j) => j !== setIdx) }) })); }
  function completeSet(exIdx, setIdx) {
    const ex = activeWorkout.exercises[exIdx];
    const s = ex.sets[setIdx];
    const wasPR = !s.done && s.weight > 0 && s.weight > maxWeightFor(ex.name);
    updateSet(exIdx, setIdx, "done", !s.done);
    if (!s.done) { if (wasPR) setPrFlash(`${ex.name}: nuevo récord de ${s.weight} kg`); setRestTimer(90); }
  }
  function finishWorkout() {
    const finished = { id: uid(), routineName: activeWorkout.routineName, date: todayISO(), exercises: activeWorkout.exercises.filter((e) => e.sets.some((s) => s.done)) };
    if (finished.exercises.length > 0) setHistory((h) => [finished, ...h]);
    setActiveWorkout(null); setTab("history");
  }
  function discardWorkout() { setActiveWorkout(null); setTab("home"); }

  const totalVolume = (w) => w.exercises.reduce((acc, e) => acc + e.sets.reduce((a, s) => a + (s.done ? s.reps * s.weight : 0), 0), 0);
  const streak = (() => {
    if (history.length === 0) return 0;
    let count = 0; let cursor = new Date();
    const dates = new Set(history.map((w) => new Date(w.date).toDateString()));
    for (let i = 0; i < 60; i++) {
      if (dates.has(cursor.toDateString())) { count++; cursor.setDate(cursor.getDate() - 1); }
      else if (i === 0) cursor.setDate(cursor.getDate() - 1);
      else break;
    }
    return count;
  })();
  const allExercisesUsed = Array.from(new Set(history.flatMap((w) => w.exercises.map((e) => e.name))));
  function addAIRoutine(aiRoutine) {
    setRoutines((rs) => [...rs, { id: uid(), name: aiRoutine.nombre, exercises: aiRoutine.ejercicios.map((e) => e.nombre).filter((n) => ALL_EXERCISE_NAMES.includes(n)) }]);
  }

  const userGoals = profile.goals || ["musculo"];
  const gi = goalInfo(userGoals[0]);

  return (
    <div style={{ background: "#16161A", minHeight: "100vh", fontFamily: "Inter, sans-serif", color: "#F2F0EB" }} className="w-full flex flex-col">
      {prFlash && <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-full" style={{ background: "#3ECF8E", color: "#0B1F14", fontWeight: 600, fontSize: 13 }}><Trophy size={16} /> {prFlash}</div>}
      {restTimer !== null && <RestTimer seconds={restTimer} onClose={() => setRestTimer(null)} />}
      {showProfile && <ProfileModal profile={profile} onClose={() => setShowProfile(false)} onSaved={(patch) => patchProfile(patch)} onLogout={() => signOut(auth)} />}

      <div className="px-5 pt-6 pb-3 flex items-center justify-between">
        <div>
          <h1 style={{ fontFamily: "'Oswald', sans-serif", fontWeight: 700, letterSpacing: "0.03em", fontSize: 22, textTransform: "uppercase" }}>Gym<span style={{ color: "#FF5A36" }}>Track</span></h1>
          <p style={{ color: "#9B9BA3", fontSize: 12, marginTop: 2 }}>Hola, {profile.name?.split(" ")[0] || "campeón"}</p>
        </div>
        <div className="flex items-center gap-2">
          {streak > 0 && <div className="flex items-center gap-1 px-3 py-1.5 rounded-full" style={{ background: "#26282E" }}><Flame size={14} color="#FF5A36" /><span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, fontWeight: 600 }}>{streak}</span></div>}
          <button onClick={() => setShowProfile(true)} className="w-9 h-9 rounded-full flex items-center justify-center font-bold overflow-hidden" style={{ background: "linear-gradient(135deg, #FF5A36, #C7371E)", color: "#16161A", fontSize: 13 }}>
            {authUser.photoURL ? <img src={authUser.photoURL} alt="" className="w-full h-full object-cover" /> : (profile.name?.trim()[0]?.toUpperCase() || "U")}
          </button>
        </div>
      </div>

      <div className="flex-1 px-5 pb-24 overflow-y-auto" style={{ maxWidth: 480, margin: "0 auto", width: "100%" }}>
        {tab === "home" && <HomeTab profile={profile} gi={gi} userGoals={userGoals} routines={routines} history={history} onStart={startWorkout} hasActive={!!activeWorkout} onResume={() => setTab("train")} onGoAI={() => setTab("ai")} />}
        {tab === "train" && <TrainTab activeWorkout={activeWorkout} routines={routines} onStart={startWorkout} addExerciseToActive={addExerciseToActive} updateSet={updateSet} addSet={addSet} removeSet={removeSet} completeSet={completeSet} finishWorkout={finishWorkout} discardWorkout={discardWorkout} maxWeightFor={maxWeightFor} />}
        {tab === "routines" && <RoutinesTab routines={routines} setRoutines={setRoutines} onStart={startWorkout} />}
        {tab === "ai" && <AITab profile={profile} gi={gi} userGoals={userGoals} history={history} onAddRoutine={addAIRoutine} />}
        {tab === "history" && <HistoryTab history={history} totalVolume={totalVolume} allExercisesUsed={allExercisesUsed} historyExerciseFilter={historyExerciseFilter} setHistoryExerciseFilter={setHistoryExerciseFilter} />}
      </div>

      <div className="fixed bottom-0 left-0 right-0 flex justify-center">
        <div className="w-full flex" style={{ maxWidth: 480, background: "#1B1C20", borderTop: "1px solid #2A2C32" }}>
          {[{ key: "home", label: "Inicio", icon: Home }, { key: "train", label: "Entrenar", icon: Dumbbell }, { key: "routines", label: "Rutinas", icon: ListChecks }, { key: "ai", label: "IA", icon: Sparkles }, { key: "history", label: "Historial", icon: History }].map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => setTab(key)} className="flex-1 flex flex-col items-center gap-1 py-3" style={{ color: tab === key ? "#FF5A36" : "#7A7B82" }}>
              <Icon size={19} /><span style={{ fontSize: 10, fontWeight: 600 }}>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileModal({ profile, onClose, onSaved, onLogout }) {
  const [weight, setWeight] = useState(profile.weight);
  const [height, setHeight] = useState(profile.height);
  const [gender, setGender] = useState(profile.gender || "hombre");
  const [goals, setGoals] = useState(profile.goals || ["musculo"]);
  const bmi = height ? (weight / ((height / 100) ** 2)).toFixed(1) : null;
  function toggleGoal(key) { setGoals((gs) => (gs.includes(key) ? gs.filter((g) => g !== key) : [...gs, key])); }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" style={{ background: "rgba(10,10,12,0.75)" }} onClick={onClose}>
      <div className="w-full max-w-[480px] rounded-t-2xl p-5 max-h-[85vh] overflow-y-auto" style={{ background: "#1B1C20" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <p style={{ fontWeight: 700, fontSize: 15 }}>{profile.name}</p>
          <button onClick={onClose}><X size={20} color="#9B9BA3" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <Field icon={Scale} placeholder="Peso (kg)" type="number" value={weight} onChange={setWeight} />
          <Field icon={Ruler} placeholder="Altura (cm)" type="number" value={height} onChange={setHeight} />
        </div>
        {bmi && <p style={{ color: "#9B9BA3", fontSize: 12, marginBottom: 14 }}>IMC actual: <span style={{ color: "#F2F0EB", fontFamily: "'JetBrains Mono', monospace" }}>{bmi}</span></p>}
        <p style={{ color: "#9B9BA3", fontSize: 11, textTransform: "uppercase", marginBottom: 8 }}>Sexo</p>
        <div className="flex gap-2 mb-5">
          {GENDERS.map((g) => (
            <button key={g.key} onClick={() => setGender(g.key)} className="flex-1 py-1.5 rounded-full" style={{ background: gender === g.key ? "#F2F0EB" : "#26282E", color: gender === g.key ? "#16161A" : "#F2F0EB", fontSize: 12.5, fontWeight: gender === g.key ? 700 : 400 }}>{g.label}</button>
          ))}
        </div>
        <p style={{ color: "#9B9BA3", fontSize: 11, textTransform: "uppercase", marginBottom: 8 }}>Objetivos</p>
        <div className="flex flex-wrap gap-2 mb-5">
          {GOALS.map((g) => { const Icon = g.icon; const active = goals.includes(g.key); return (
            <button key={g.key} onClick={() => toggleGoal(g.key)} className="px-3 py-1.5 rounded-full flex items-center gap-1.5" style={{ background: active ? g.color : "#26282E", color: active ? "#16161A" : "#F2F0EB", fontSize: 12, fontWeight: active ? 700 : 400 }}><Icon size={13} /> {g.label}</button>
          ); })}
        </div>
        <button onClick={() => { onSaved({ weight: Number(weight), height: Number(height), gender, goals }); onClose(); }} className="w-full rounded-lg py-3 mb-2" style={{ background: "#FF5A36", color: "#16161A", fontWeight: 700 }}>Guardar cambios</button>
        <button onClick={onLogout} className="w-full rounded-lg py-3 flex items-center justify-center gap-2" style={{ background: "#26282E", color: "#F2F0EB", fontWeight: 600, fontSize: 13.5 }}><LogOut size={15} /> Cerrar sesión</button>
      </div>
    </div>
  );
}

function HomeTab({ profile, gi, userGoals, routines, history, onStart, hasActive, onResume, onGoAI }) {
  const lastWorkout = history[0];
  const totalSessions = history.length;
  const nextRoutineIdx = lastWorkout ? (routines.findIndex((r) => r.name === lastWorkout.routineName) + 1) % Math.max(routines.length, 1) : 0;
  const suggested = routines[nextRoutineIdx] || routines[0];
  const goalChips = goalsInfo(userGoals);

  return (
    <div className="pt-2">
      {hasActive && <button onClick={onResume} className="w-full mb-4 rounded-xl px-4 py-3 flex items-center justify-between" style={{ background: "#FF5A36", color: "#16161A" }}><span style={{ fontWeight: 700, fontSize: 14 }}>Entrenamiento en curso — continuar</span><ChevronRight size={18} /></button>}
      <div className="rounded-2xl p-5 mb-4 relative overflow-hidden" style={{ background: "linear-gradient(160deg, #241A16 0%, #1F2024 55%)", border: "1px solid #2A2C32" }}>
        <div className="flex flex-wrap items-center gap-1.5 mb-1">
          {goalChips.map((g) => { const Icon = g.icon; return <span key={g.key} className="flex items-center gap-1" style={{ color: g.color, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600 }}><Icon size={12} /> {g.label}</span>; })}
        </div>
        <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 24, fontWeight: 600 }}>{suggested ? suggested.name : "Entrenamiento libre"}</h2>
        <BarbellVisual weight={60} />
        {suggested && <p style={{ color: "#9B9BA3", fontSize: 12.5, marginBottom: 12 }}>{suggested.exercises.join(" · ")}</p>}
        <button onClick={() => onStart(suggested)} className="w-full rounded-lg py-2.5 flex items-center justify-center gap-2 mt-2" style={{ background: "#FF5A36", color: "#16161A", fontWeight: 700, fontSize: 14 }}><Play size={16} /> Empezar entrenamiento</button>
        <button onClick={() => onStart(null)} className="w-full mt-2 text-center" style={{ color: "#9B9BA3", fontSize: 12.5 }}>o entrenar libre</button>
      </div>
      <button onClick={onGoAI} className="w-full rounded-xl p-4 mb-4 flex items-center gap-3 text-left" style={{ background: "linear-gradient(135deg, rgba(255,90,54,0.14), rgba(91,127,166,0.10))", border: "1px solid #2A2C32" }}>
        <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#FF5A36" }}><Sparkles size={17} color="#16161A" /></div>
        <div className="flex-1"><p style={{ fontWeight: 700, fontSize: 13.5 }}>Pide una rutina a la IA</p><p style={{ color: "#9B9BA3", fontSize: 11.5 }}>Basada en tu peso, altura y objetivos</p></div>
        <ChevronRight size={17} color="#7A7B82" />
      </button>
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div className="rounded-xl p-4" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}><p style={{ color: "#9B9BA3", fontSize: 11 }}>Entrenamientos totales</p><p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 26, fontWeight: 700, marginTop: 4 }}>{totalSessions}</p></div>
        <div className="rounded-xl p-4" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}><p style={{ color: "#9B9BA3", fontSize: 11 }}>Último entreno</p><p style={{ fontSize: 15, fontWeight: 600, marginTop: 8 }}>{lastWorkout ? formatDate(lastWorkout.date) : "—"}</p></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl p-4 flex items-center gap-2" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}><Scale size={15} color="#7A7B82" /><div><p style={{ color: "#9B9BA3", fontSize: 10.5 }}>Peso</p><p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 15, fontWeight: 600 }}>{profile.weight} kg</p></div></div>
        <div className="rounded-xl p-4 flex items-center gap-2" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}><Ruler size={15} color="#7A7B82" /><div><p style={{ color: "#9B9BA3", fontSize: 10.5 }}>Altura</p><p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 15, fontWeight: 600 }}>{profile.height} cm</p></div></div>
      </div>
    </div>
  );
}

function TrainTab({ activeWorkout, routines, onStart, addExerciseToActive, updateSet, addSet, removeSet, completeSet, finishWorkout, discardWorkout, maxWeightFor }) {
  const [showPicker, setShowPicker] = useState(false);
  if (!activeWorkout) {
    return (
      <div className="pt-2">
        <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Elige cómo entrenar</h2>
        <div className="flex flex-col gap-2.5">
          {routines.map((r) => (
            <button key={r.id} onClick={() => onStart(r)} className="rounded-xl px-4 py-3.5 flex items-center justify-between text-left" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}>
              <div><p style={{ fontWeight: 600, fontSize: 15 }}>{r.name}</p><p style={{ color: "#9B9BA3", fontSize: 12 }}>{r.exercises.length} ejercicios</p></div>
              <ChevronRight size={18} color="#9B9BA3" />
            </button>
          ))}
          <button onClick={() => onStart(null)} className="rounded-xl px-4 py-3.5 flex items-center justify-between text-left" style={{ background: "transparent", border: "1px dashed #3A3C42" }}>
            <p style={{ fontWeight: 600, fontSize: 15, color: "#9B9BA3" }}>Entrenamiento libre</p><ChevronRight size={18} color="#9B9BA3" />
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="pt-2 pb-4">
      <div className="flex items-center justify-between mb-4">
        <div><p style={{ color: "#9B9BA3", fontSize: 11, textTransform: "uppercase" }}>En curso</p><h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 20, fontWeight: 600 }}>{activeWorkout.routineName}</h2></div>
        <button onClick={discardWorkout} style={{ color: "#9B9BA3" }}><X size={20} /></button>
      </div>
      <div className="flex flex-col gap-4">
        {activeWorkout.exercises.map((ex, exIdx) => {
          const pr = maxWeightFor(ex.name);
          return (
            <div key={exIdx} className="rounded-xl p-4" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}>
              <div className="flex items-center justify-between mb-2"><p style={{ fontWeight: 700, fontSize: 15 }}>{ex.name}</p>{pr > 0 && <span style={{ fontSize: 11, color: "#9B9BA3", display: "flex", alignItems: "center", gap: 4 }}><Trophy size={12} color="#FF5A36" /> {pr} kg</span>}</div>
              <div className="flex flex-col gap-1.5">
                <div className="grid grid-cols-[24px_1fr_1fr_32px_32px] gap-2 items-center px-1" style={{ color: "#7A7B82", fontSize: 10.5 }}><span>#</span><span>KG</span><span>REPS</span><span></span><span></span></div>
                {ex.sets.map((s, setIdx) => (
                  <div key={setIdx} className="grid grid-cols-[24px_1fr_1fr_32px_32px] gap-2 items-center">
                    <span style={{ color: "#7A7B82", fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }}>{setIdx + 1}</span>
                    <input type="number" value={s.weight} onChange={(e) => updateSet(exIdx, setIdx, "weight", Number(e.target.value))} className="rounded-md px-2 py-1.5 text-center" style={{ background: "#26282E", color: "#F2F0EB", border: "none", fontFamily: "'JetBrains Mono', monospace", fontSize: 14 }} />
                    <input type="number" value={s.reps} onChange={(e) => updateSet(exIdx, setIdx, "reps", Number(e.target.value))} className="rounded-md px-2 py-1.5 text-center" style={{ background: "#26282E", color: "#F2F0EB", border: "none", fontFamily: "'JetBrains Mono', monospace", fontSize: 14 }} />
                    <button onClick={() => completeSet(exIdx, setIdx)} className="w-8 h-8 rounded-md flex items-center justify-center" style={{ background: s.done ? "#3ECF8E" : "#26282E", color: s.done ? "#0B1F14" : "#7A7B82" }}><Check size={15} /></button>
                    <button onClick={() => removeSet(exIdx, setIdx)} className="w-8 h-8 rounded-md flex items-center justify-center" style={{ color: "#7A7B82" }}><Trash2 size={14} /></button>
                  </div>
                ))}
              </div>
              <button onClick={() => addSet(exIdx)} className="mt-2 flex items-center gap-1" style={{ color: "#FF5A36", fontSize: 12.5, fontWeight: 600 }}><Plus size={14} /> Añadir serie</button>
            </div>
          );
        })}
      </div>
      <button onClick={() => setShowPicker(true)} className="w-full mt-4 rounded-xl py-3 flex items-center justify-center gap-2" style={{ border: "1px dashed #3A3C42", color: "#9B9BA3", fontSize: 13.5 }}><Plus size={16} /> Añadir ejercicio</button>
      <button onClick={finishWorkout} className="w-full mt-3 rounded-xl py-3" style={{ background: "#3ECF8E", color: "#0B1F14", fontWeight: 700 }}>Finalizar entrenamiento</button>
      {showPicker && <ExercisePicker onPick={(name) => { addExerciseToActive(name); setShowPicker(false); }} onClose={() => setShowPicker(false)} />}
    </div>
  );
}

function ExercisePicker({ onPick, onClose }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" style={{ background: "rgba(10,10,12,0.75)" }} onClick={onClose}>
      <div className="w-full max-w-[480px] rounded-t-2xl p-5 max-h-[75vh] overflow-y-auto" style={{ background: "#1B1C20" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3"><p style={{ fontWeight: 700, fontSize: 16 }}>Elegir ejercicio</p><button onClick={onClose}><X size={20} color="#9B9BA3" /></button></div>
        {Object.entries(EXERCISE_LIBRARY).map(([cat, list]) => (
          <div key={cat} className="mb-3">
            <p style={{ color: "#9B9BA3", fontSize: 11, textTransform: "uppercase", marginBottom: 6 }}>{cat}</p>
            <div className="flex flex-wrap gap-2">{list.map((name) => <button key={name} onClick={() => onPick(name)} className="px-3 py-1.5 rounded-full" style={{ background: "#26282E", fontSize: 12.5 }}>{name}</button>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RoutinesTab({ routines, setRoutines, onStart }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState([]);
  function saveNew() { if (!name.trim() || selected.length === 0) return; setRoutines((rs) => [...rs, { id: uid(), name: name.trim(), exercises: selected }]); setName(""); setSelected([]); setCreating(false); }
  function deleteRoutine(id) { setRoutines((rs) => rs.filter((r) => r.id !== id)); }
  function toggleExercise(ex) { setSelected((s) => (s.includes(ex) ? s.filter((x) => x !== ex) : [...s, ex])); }
  return (
    <div className="pt-2">
      <div className="flex items-center justify-between mb-3"><h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 20, fontWeight: 600 }}>Tus rutinas</h2><button onClick={() => setCreating(true)} className="flex items-center gap-1 px-3 py-1.5 rounded-full" style={{ background: "#FF5A36", color: "#16161A", fontSize: 12.5, fontWeight: 700 }}><Plus size={14} /> Nueva</button></div>
      <div className="flex flex-col gap-2.5">
        {routines.map((r) => (
          <div key={r.id} className="rounded-xl p-4" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}>
            <div className="flex items-start justify-between"><div><p style={{ fontWeight: 700, fontSize: 15 }}>{r.name}</p><p style={{ color: "#9B9BA3", fontSize: 12, marginTop: 3 }}>{r.exercises.join(" · ")}</p></div><button onClick={() => deleteRoutine(r.id)}><Trash2 size={16} color="#7A7B82" /></button></div>
            <button onClick={() => onStart(r)} className="mt-3 w-full rounded-lg py-2 flex items-center justify-center gap-2" style={{ background: "#26282E", color: "#F2F0EB", fontSize: 13, fontWeight: 600 }}><Play size={14} /> Empezar</button>
          </div>
        ))}
      </div>
      {creating && (
        <div className="fixed inset-0 z-40 flex items-end justify-center" style={{ background: "rgba(10,10,12,0.75)" }} onClick={() => setCreating(false)}>
          <div className="w-full max-w-[480px] rounded-t-2xl p-5 max-h-[80vh] overflow-y-auto" style={{ background: "#1B1C20" }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4"><p style={{ fontWeight: 700, fontSize: 16 }}>Nueva rutina</p><button onClick={() => setCreating(false)}><X size={20} color="#9B9BA3" /></button></div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre de la rutina" className="w-full rounded-lg px-3 py-2.5 mb-4" style={{ background: "#26282E", border: "none", color: "#F2F0EB", fontSize: 14 }} />
            <p style={{ color: "#9B9BA3", fontSize: 11, textTransform: "uppercase", marginBottom: 8 }}>Elige ejercicios ({selected.length})</p>
            {Object.entries(EXERCISE_LIBRARY).map(([cat, list]) => (
              <div key={cat} className="mb-3">
                <p style={{ color: "#7A7B82", fontSize: 11, marginBottom: 6 }}>{cat}</p>
                <div className="flex flex-wrap gap-2">{list.map((ex) => <button key={ex} onClick={() => toggleExercise(ex)} className="px-3 py-1.5 rounded-full" style={{ background: selected.includes(ex) ? "#FF5A36" : "#26282E", color: selected.includes(ex) ? "#16161A" : "#F2F0EB", fontSize: 12.5, fontWeight: selected.includes(ex) ? 700 : 400 }}>{ex}</button>)}</div>
              </div>
            ))}
            <button onClick={saveNew} className="w-full mt-2 rounded-lg py-3" style={{ background: "#3ECF8E", color: "#0B1F14", fontWeight: 700 }}>Guardar rutina</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- AI Tab ----------
// Llama a /api/ai (función serverless), que a su vez llama a la API de
// Anthropic con tu clave guardada de forma segura en el servidor.
function AITab({ profile, gi, userGoals, history, onAddRoutine }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const goalChips = goalsInfo(userGoals);
  const goalLabels = goalChips.map((g) => g.label).join(" + ");

  async function askAI() {
    setLoading(true); setError(""); setResult(null); setAdded(false);
    const prompt = `Eres un entrenador personal de gimnasio. Datos del usuario:
- Sexo: ${GENDERS.find((g) => g.key === profile.gender)?.label || "No especificado"}
- Peso: ${profile.weight} kg
- Altura: ${profile.height} cm
- Objetivos: ${goalLabels}
- Entrenamientos registrados hasta ahora: ${history.length}

Ejercicios disponibles (usa EXCLUSIVAMENTE nombres de esta lista, tal cual): ${ALL_EXERCISE_NAMES.join(", ")}.

Genera una rutina de 4 a 6 ejercicios. Responde ÚNICAMENTE con JSON válido, sin texto adicional, con este formato exacto:
{"analisis": "2-3 frases en español", "rutina": {"nombre": "string", "ejercicios": [{"nombre": "nombre exacto de la lista", "series": 3, "reps": 10, "nota": "consejo breve"}]}}`;
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      const clean = data.text.replace(/```json|```/g, "").trim();
      setResult(JSON.parse(clean));
    } catch (e) {
      console.error(e);
      setError("No se pudo generar la recomendación. Comprueba que /api/ai esté desplegado con tu ANTHROPIC_API_KEY.");
    }
    setLoading(false);
  }

  return (
    <div className="pt-2">
      <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 20, fontWeight: 600, marginBottom: 4 }}>Asistente IA</h2>
      <p style={{ color: "#9B9BA3", fontSize: 12.5, marginBottom: 14 }}>Elige los mejores ejercicios según tu perfil.</p>
      <div className="rounded-xl p-4 mb-4 flex items-center gap-3" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}>
        <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: gi.color }}><gi.icon size={17} color="#16161A" /></div>
        <div className="flex-1"><p style={{ fontWeight: 700, fontSize: 13.5 }}>{goalLabels}</p><p style={{ color: "#9B9BA3", fontSize: 11.5 }}>{profile.weight} kg · {profile.height} cm</p></div>
      </div>
      <button onClick={askAI} disabled={loading} className="w-full rounded-xl py-3 flex items-center justify-center gap-2 mb-4" style={{ background: "#FF5A36", color: "#16161A", fontWeight: 700, fontSize: 14, opacity: loading ? 0.7 : 1 }}>
        {loading ? <><Loader2 size={16} className="animate-spin" /> Pensando la mejor rutina…</> : <><Wand2 size={16} /> Generar recomendación</>}
      </button>
      {error && <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg mb-4" style={{ background: "rgba(255,90,54,0.12)", color: "#FF8A6B", fontSize: 12.5 }}><AlertCircle size={14} /> {error}</div>}
      {result && (
        <div className="rounded-xl p-4" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}>
          <p style={{ color: "#9B9BA3", fontSize: 12.5, lineHeight: 1.5, marginBottom: 14 }}>{result.analisis}</p>
          <p style={{ fontFamily: "'Oswald', sans-serif", fontSize: 17, fontWeight: 600, marginBottom: 10 }}>{result.rutina.nombre}</p>
          <div className="flex flex-col gap-2.5 mb-4">
            {result.rutina.ejercicios.map((e, i) => (
              <div key={i} className="rounded-lg p-3" style={{ background: "#26282E" }}>
                <div className="flex items-center justify-between"><p style={{ fontWeight: 600, fontSize: 13.5 }}>{e.nombre}</p><span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12.5, color: "#FF5A36" }}>{e.series}×{e.reps}</span></div>
                {e.nota && <p style={{ color: "#9B9BA3", fontSize: 11.5, marginTop: 3 }}>{e.nota}</p>}
              </div>
            ))}
          </div>
          <button onClick={() => { onAddRoutine(result.rutina); setAdded(true); }} disabled={added} className="w-full rounded-lg py-2.5 flex items-center justify-center gap-2" style={{ background: added ? "#26282E" : "#3ECF8E", color: added ? "#9B9BA3" : "#0B1F14", fontWeight: 700, fontSize: 13.5 }}>
            {added ? <><Check size={15} /> Añadida a tus rutinas</> : "Añadir a mis rutinas"}
          </button>
        </div>
      )}
    </div>
  );
}

function HistoryTab({ history, totalVolume, allExercisesUsed, historyExerciseFilter, setHistoryExerciseFilter }) {
  const [expanded, setExpanded] = useState(null);
  const chartData = historyExerciseFilter
    ? history.filter((w) => w.exercises.some((e) => e.name === historyExerciseFilter)).map((w) => { const ex = w.exercises.find((e) => e.name === historyExerciseFilter); const max = Math.max(...ex.sets.filter((s) => s.done).map((s) => s.weight), 0); return { date: formatDate(w.date), peso: max }; }).reverse()
    : [];
  if (history.length === 0) return <div className="pt-16 flex flex-col items-center text-center"><Dumbbell size={32} color="#3A3C42" /><p style={{ color: "#9B9BA3", fontSize: 13.5, marginTop: 10 }}>Aún no hay entrenamientos registrados.<br />Empieza uno desde la pestaña Entrenar.</p></div>;
  return (
    <div className="pt-2">
      <h2 style={{ fontFamily: "'Oswald', sans-serif", fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Progreso</h2>
      {allExercisesUsed.length > 0 && (
        <div className="rounded-xl p-4 mb-4" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}>
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp size={15} color="#FF5A36" />
            <select value={historyExerciseFilter || allExercisesUsed[0]} onChange={(e) => setHistoryExerciseFilter(e.target.value)} className="flex-1 rounded-md px-2 py-1.5" style={{ background: "#26282E", color: "#F2F0EB", border: "none", fontSize: 13 }}>
              {allExercisesUsed.map((ex) => <option key={ex} value={ex}>{ex}</option>)}
            </select>
          </div>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={chartData.length ? chartData : [{ date: "", peso: 0 }]}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A2C32" />
              <XAxis dataKey="date" tick={{ fill: "#7A7B82", fontSize: 10 }} />
              <YAxis tick={{ fill: "#7A7B82", fontSize: 10 }} />
              <Tooltip contentStyle={{ background: "#1B1C20", border: "1px solid #2A2C32", fontSize: 12 }} />
              <Line type="monotone" dataKey="peso" stroke="#FF5A36" strokeWidth={2} dot={{ r: 3, fill: "#FF5A36" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      <p style={{ color: "#9B9BA3", fontSize: 11, textTransform: "uppercase", marginBottom: 8 }}>Sesiones</p>
      <div className="flex flex-col gap-2.5">
        {history.map((w) => (
          <div key={w.id} className="rounded-xl p-4" style={{ background: "#1F2024", border: "1px solid #2A2C32" }}>
            <button onClick={() => setExpanded(expanded === w.id ? null : w.id)} className="w-full flex items-center justify-between text-left">
              <div><p style={{ fontWeight: 700, fontSize: 14.5 }}>{w.routineName}</p><p style={{ color: "#9B9BA3", fontSize: 12, display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}><Calendar size={11} /> {formatDate(w.date)} · {totalVolume(w).toLocaleString("es-ES")} kg volumen</p></div>
              <ChevronRight size={16} color="#7A7B82" style={{ transform: expanded === w.id ? "rotate(90deg)" : "none" }} />
            </button>
            {expanded === w.id && (
              <div className="mt-3 flex flex-col gap-2">
                {w.exercises.map((e, i) => (
                  <div key={i} style={{ borderTop: "1px solid #2A2C32", paddingTop: 8 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 3 }}>{e.name}</p>
                    <p style={{ color: "#9B9BA3", fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }}>{e.sets.filter((s) => s.done).map((s) => `${s.weight}kg×${s.reps}`).join("  ")}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
