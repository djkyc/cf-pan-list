import { CheckCircle2, ChevronDown, ChevronUp, CircleAlert, Loader2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatSize } from "@/lib/format";
import { cancelUpload, clearFinishedUploads, useUploads, type UploadTask } from "@/lib/upload";

function StatusIcon({ task }: { task: UploadTask }) {
  switch (task.status) {
    case "done":
      return <CheckCircle2 className="size-4 text-emerald-500" />;
    case "error":
      return <CircleAlert className="size-4 text-destructive" />;
    case "uploading":
      return <Loader2 className="size-4 animate-spin text-muted-foreground" />;
    default:
      return null;
  }
}

const STATUS_TEXT: Record<UploadTask["status"], string> = {
  pending: "等待中",
  uploading: "上传中",
  done: "已完成",
  error: "失败",
  canceled: "已取消",
};

/** Floating upload queue in the bottom-right corner. */
export function UploadPanel() {
  const tasks = useUploads();
  const [collapsed, setCollapsed] = useState(false);
  if (tasks.length === 0) return null;

  const active = tasks.filter((t) => t.status === "uploading" || t.status === "pending").length;

  return (
    <div className="fixed right-4 bottom-4 z-50 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg">
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <span className="text-sm font-medium">{active > 0 ? `正在上传 ${active} 个文件` : "上传完成"}</span>
        <div className="ml-auto flex items-center">
          <Button variant="ghost" size="icon-sm" aria-label={collapsed ? "展开" : "收起"} onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? <ChevronUp /> : <ChevronDown />}
          </Button>
          {active === 0 && (
            <Button variant="ghost" size="icon-sm" aria-label="关闭" onClick={clearFinishedUploads}>
              <X />
            </Button>
          )}
        </div>
      </div>
      {!collapsed && (
        <ScrollArea className="max-h-72">
          <ul className="divide-y">
            {tasks.map((t) => {
              const pct = t.file.size > 0 ? Math.min(100, Math.round((t.loaded / t.file.size) * 100)) : 100;
              return (
                <li key={t.id} className="grid gap-1.5 px-3 py-2">
                  <div className="flex items-center gap-2 text-sm">
                    <StatusIcon task={t} />
                    <span className="min-w-0 flex-1 truncate" title={t.file.name}>
                      {t.file.name}
                    </span>
                    {(t.status === "pending" || t.status === "uploading") && (
                      <Button variant="ghost" size="icon-xs" aria-label="取消" onClick={() => cancelUpload(t.id)}>
                        <X />
                      </Button>
                    )}
                  </div>
                  {t.status === "uploading" && <Progress value={pct} className="h-1.5" />}
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span className={t.status === "error" ? "truncate text-destructive" : undefined} title={t.error}>
                      {t.status === "error" ? t.error : STATUS_TEXT[t.status]}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {t.status === "uploading" ? `${formatSize(t.loaded)} / ` : ""}
                      {formatSize(t.file.size)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      )}
    </div>
  );
}
