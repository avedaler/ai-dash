import type { LucideIcon } from "lucide-react";

export default function WidgetCard({
  title,
  icon: Icon,
  value,
  subtitle,
  children,
  className = "",
}: {
  title: string;
  icon?: LucideIcon;
  value?: string | number;
  subtitle?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border border-border bg-surface p-4 ${className}`}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-muted">{title}</h3>
        {Icon && <Icon size={16} className="text-muted" />}
      </div>
      {value !== undefined && (
        <div className="space-y-1">
          <p className="text-2xl font-semibold">{value}</p>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        </div>
      )}
      {children}
    </div>
  );
}
