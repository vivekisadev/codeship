"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Settings, ExternalLink, Zap, Flame, CodeSquare, RefreshCw, LogOut, Trophy } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WelcomeToast } from "@/components/WelcomeToast";
import { Navbar } from "@/components/Navbar";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState, useEffect } from "react";

const calculateStreak = (submissions: any[]) => {
  if (!submissions || submissions.length === 0) return 0;
  
  // LeetCode resets at 00:00 UTC. Convert timestamps to UTC date strings (YYYY-MM-DD).
  const dates = [...new Set(submissions.map(s => {
    return new Date(s.createdAt).toISOString().split('T')[0];
  }))]
    .map(d => new Date(d + 'T00:00:00Z'))
    .sort((a, b) => b.getTime() - a.getTime());

  const todayString = new Date().toISOString().split('T')[0];
  const today = new Date(todayString + 'T00:00:00Z'); // UTC midnight today
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1); // UTC midnight yesterday

  const firstSubDate = dates[0];

  // If latest submission is neither today nor yesterday (in UTC), streak is broken
  if (firstSubDate.getTime() !== today.getTime() && firstSubDate.getTime() !== yesterday.getTime()) {
    return 0;
  }

  let streak = 0;
  let expectedDate = new Date(firstSubDate);

  for (const d of dates) {
    if (d.getTime() === expectedDate.getTime()) {
      streak++;
      expectedDate.setUTCDate(expectedDate.getUTCDate() - 1); // Walk back one calendar day in UTC
    } else {
      break;
    }
  }

  return streak;
};

export function DashboardClientUI({
  session,
  user,
  submissions,
  featuredTopSolutions = [],
}: {
  session: any;
  user: any;
  submissions: any[];
  featuredTopSolutions?: any[];
}) {
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled((prev) => {
        if (!prev && window.scrollY > 60) return true;
        if (prev && window.scrollY < 20) return false;
        return prev;
      });
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => setIsRefreshing(false), 1000); // UI feel
  };

  const problemsSolved = submissions.length;
  const currentStreak = calculateStreak(submissions);
  const linesCommitted = submissions.length * 34; // Beautiful pseudo-metric

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } }
  };

  return (
    <>
      <WelcomeToast userName={session.user.name} />
      
      {/* Top Navigation */}
      <Navbar
        rightContent={
          <>
            <Link href="/settings" className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', fontSize: '0.875rem' }}>
              <Settings size={16} /> Settings
            </Link>
            <button onClick={() => signOut({ callbackUrl: "/" })} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', fontSize: '0.875rem' }}>
              <LogOut size={16} /> Logout
            </button>
          </>
        }
      />

      <div style={{ minHeight: '100vh', padding: '40px 24px', maxWidth: '1000px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '48px', paddingBottom: '100px' }}>
      <motion.div variants={containerVariants} initial="hidden" animate="visible" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
        {/* Welcome Section */}
        <motion.div variants={itemVariants}>
          <h1 className="heading-lg" style={{ fontSize: '2.5rem', marginBottom: '8px' }}>
            Hello, <span className="text-gradient">{session.user.name?.split(" ")[0] || "Developer"}</span>!
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem' }}>Here's your algorithmic progress at a glance.</p>
        </motion.div>

        {featuredTopSolutions.length > 0 && (
          <motion.div
            variants={itemVariants}
            className="glass-panel"
            style={{
              padding: '20px 24px',
              borderRadius: '18px',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              background: 'rgba(16, 185, 129, 0.06)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Trophy size={20} style={{ color: '#10b981' }} />
                <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                  Your solution is featured on the Problems Leaderboard!
                </span>
              </div>
              <Link
                href="/problems"
                style={{ fontSize: '0.85rem', fontWeight: 600, color: '#10b981', textDecoration: 'none' }}
              >
                Browse All Problems →
              </Link>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {featuredTopSolutions.map((sol: any) => (
                <Link
                  key={sol.id}
                  href={`/problems/${sol.problem.titleSlug}`}
                  style={{
                    textDecoration: 'none',
                    padding: '6px 12px',
                    borderRadius: '9999px',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--surface-base)',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span>{sol.problem.title}</span>
                  <span style={{ color: '#10b981' }}>{sol.runtimeLabel || sol.language}</span>
                </Link>
              ))}
            </div>
          </motion.div>
        )}

        {/* Metrics Grid */}
        <motion.div variants={itemVariants} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
          {/* Problems Solved */}
          <motion.div whileHover={{ translateY: -2 }} className="bento-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontWeight: '500', marginBottom: '16px' }}>
              <Zap size={16} /> Problems Solved
            </div>
            <div style={{ fontSize: '3rem', fontWeight: 'bold', lineHeight: '1', color: 'var(--text-primary)' }}>{problemsSolved}</div>
            <div style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginTop: '12px' }}>Tracked algorithms via Codeship</div>
          </motion.div>

          {/* Current Streak */}
          <motion.div whileHover={{ translateY: -2 }} className="bento-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontWeight: '500', marginBottom: '16px' }}>
              <Flame size={16} /> Current Streak
            </div>
            <div style={{ fontSize: '3rem', fontWeight: 'bold', lineHeight: '1', color: 'var(--text-primary)' }}>
              {currentStreak} <span style={{ fontSize: '1rem', color: 'var(--text-tertiary)' }}>Days</span>
            </div>
            <div style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginTop: '12px' }}>Keep the momentum going!</div>
          </motion.div>

          {/* Lines Committed */}
          <motion.div whileHover={{ translateY: -2 }} className="bento-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontWeight: '500', marginBottom: '16px' }}>
              <CodeSquare size={16} /> Lines Committed
            </div>
            <div style={{ fontSize: '3rem', fontWeight: 'bold', lineHeight: '1', color: 'var(--text-primary)' }}>{linesCommitted.toLocaleString()}</div>
            <div style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginTop: '12px' }}>Estimated lines written</div>
          </motion.div>
        </motion.div>

        {/* Recent Submissions */}
        <motion.div variants={itemVariants} className="glass-panel" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <h2 className="display-font" style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Recent Submissions</h2>
              <button 
                onClick={handleRefresh} 
                className="btn-secondary" 
                style={{ padding: '6px 12px', fontSize: '0.875rem', gap: '6px', opacity: isRefreshing ? 0.7 : 1 }}
              >
                <RefreshCw size={14} style={{ animation: isRefreshing ? 'spin 1s linear infinite' : 'none' }} />
                Refresh
              </button>
            </div>
            {user.targetRepo && (
              <a href={`https://github.com/${user.targetRepo}`} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ExternalLink size={16} /> View Repository
              </a>
            )}
          </div>

          {submissions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '64px 24px', background: 'var(--tile-bg)', borderRadius: '16px', border: '1px dashed var(--border-subtle)' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px auto' }}>
                <CodeSquare size={24} color="var(--text-tertiary)" />
              </div>
              <p style={{ color: 'var(--text-primary)', fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '8px' }}>No solutions captured yet</p>
              <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>Go to LeetCode and submit a passing solution to see it sync here magically.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {submissions.map((sub, i) => (
                <motion.div 
                  key={sub.id} 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + (i * 0.1) }}
                  whileHover={{ scale: 1.02, translateY: -4, borderColor: 'var(--border-glow)', boxShadow: '0 30px 60px -12px rgba(0, 0, 0, 0.1), 0 4px 12px rgba(0, 0, 0, 0.03)' }}
                  className="mockup-card" 
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px', background: 'var(--tile-bg)', border: '1px solid var(--border-subtle)', cursor: 'default' }}
                >
                  <div>
                    <h3 style={{ fontWeight: '600', fontSize: '1.15rem', marginBottom: '6px' }}>{sub.title}</h3>
                    <div style={{ display: 'flex', gap: '16px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '500' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--text-primary)' }}></div>
                        {sub.language}
                      </span>
                      <span>{new Date(sub.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  <div style={{ background: 'rgba(16,185,129,0.1)', color: 'var(--success)', padding: '6px 16px', borderRadius: 'var(--radius-full)', fontSize: '0.875rem', fontWeight: 'bold' }}>
                    {sub.status.toUpperCase()}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </motion.div>
    </div>
    </>
  );
}
