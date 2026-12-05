
import ResetPasswordForm from "./reset-password-form";
import styles from "./reset-password.module.css";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className={styles.page}>
      <ResetPasswordForm token={params.token || ""} />
    </main>
  );
}
