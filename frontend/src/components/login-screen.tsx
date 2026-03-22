"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getErrorMessage, login, readSession } from "@/lib/api";
import styles from "./login-screen.module.css";

export function LoginScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("user");
  const [password, setPassword] = useState("password");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const session = await readSession();

        if (!cancelled && session.authenticated) {
          router.replace("/");
        }
      } catch {
        // Keep the login screen available even if the backend is still booting.
      }
    }

    void checkSession();

    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await login(username, password);
      router.replace("/");
    } catch (nextError) {
      setError(getErrorMessage(nextError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <section className={styles.hero}>
          <span className={styles.eyebrow}>Local MVP</span>
          <div>
            <h1 className={styles.title}>Momentum Board</h1>
            <p className={styles.text}>
              A focused Kanban board with five fixed lanes, local auth, backend
              persistence, and an AI workflow that will preview changes before
              they land.
            </p>
          </div>
          <div className={styles.highlights}>
            <div className={styles.highlight}>
              <p className={styles.highlightLabel}>Stack</p>
              <p className={styles.highlightText}>
                Next.js on the frontend, FastAPI on the backend, SQLite for
                local persistence.
              </p>
            </div>
            <div className={styles.highlight}>
              <p className={styles.highlightLabel}>Scope</p>
              <p className={styles.highlightText}>
                One user, one board, five columns, crisp drag-and-drop, and no
                extra workflow noise.
              </p>
            </div>
          </div>
        </section>

        <section className={styles.panel}>
          <div>
            <h2 className={styles.panelTitle}>Sign in</h2>
            <p className={styles.panelText}>
              Use the hardcoded local account to enter the board.
            </p>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="username">
                Username
              </label>
              <input
                id="username"
                className={styles.input}
                value={username}
                autoComplete="username"
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="password">
                Password
              </label>
              <input
                id="password"
                className={styles.input}
                type="password"
                value={password}
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>

            {error ? <p className={styles.error}>{error}</p> : null}

            <button type="submit" className={styles.submit} disabled={submitting}>
              {submitting ? "Signing in..." : "Open board"}
            </button>
          </form>

          <p className={styles.hint}>
            Demo credentials: <strong>user</strong> / <strong>password</strong>
          </p>
        </section>
      </div>
    </main>
  );
}
