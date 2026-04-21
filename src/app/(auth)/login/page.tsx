import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-sm space-y-8 px-4">
        <div className="text-center space-y-2">
          <div className="text-2xl font-semibold tracking-tight text-foreground">
            Meralta Films
          </div>
          <div className="text-sm text-muted-foreground">
            Development Engine
          </div>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
