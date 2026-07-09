interface StatCardProps {
  label: string;
  value: string | number;
  tone?: "default" | "success" | "danger" | "accent";
  icon?: React.ReactNode;
}

const TONE_CLASSES: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "text-ink",
  success: "text-success",
  danger: "text-danger",
  accent: "text-accent",
};

export default function StatCard({ label, value, tone = "default", icon }: StatCardProps) {
  return (
    <div className="flex flex-1 items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3">
      {icon && (
        <div className={["shrink-0", TONE_CLASSES[tone]].join(" ")}>{icon}</div>
      )}
      <div>
        <div className={["font-display font-mono text-2xl font-semibold tabular-nums", TONE_CLASSES[tone]].join(" ")}>
          {value}
        </div>
        <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      </div>
    </div>
  );
}
