import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal, Pencil, Plug, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { api, errorMessage } from "@/lib/api";
import type { Mount, MountInput } from "@/lib/types";
import { MountFormSheet } from "./mount-form";

const mountsKey = ["admin", "mounts"] as const;

function StatusBadge({ mount }: { mount: Mount }) {
  if (mount.disabled) return <Badge variant="secondary">已停用</Badge>;
  if (mount.status === "ok") return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">正常</Badge>;
  if (mount.status === "error")
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="destructive" className="cursor-help">
            错误
          </Badge>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs break-all">{mount.error || "未知错误"}</TooltipContent>
      </Tooltip>
    );
  return <Badge variant="outline">未检测</Badge>;
}

export function MountsPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Mount | "new" | null>(null);
  const [deleting, setDeleting] = useState<Mount | null>(null);

  const drivers = useQuery({ queryKey: ["admin", "drivers"], queryFn: api.admin.drivers, staleTime: Infinity });
  const mounts = useQuery({ queryKey: mountsKey, queryFn: api.admin.mounts });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: mountsKey });
    void qc.invalidateQueries({ queryKey: ["fs", "list"] });
  };

  const save = useMutation({
    mutationFn: (input: MountInput) =>
      editing && editing !== "new" ? api.admin.updateMount(editing.id, input) : api.admin.createMount(input),
    onSuccess: (m) => {
      setEditing(null);
      invalidate();
      if (m.status === "error") toast.warning(`已保存，但存储初始化失败：${m.error ?? ""}`);
      else toast.success("已保存");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.admin.deleteMount(id),
    onSuccess: () => {
      setDeleting(null);
      invalidate();
      toast.success("已删除挂载");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const test = useMutation({
    mutationFn: (id: string) => api.admin.testMount(id),
    onSuccess: (r) => {
      invalidate();
      if (r.ok) toast.success("连接正常");
      else toast.error(`连接失败：${r.error ?? ""}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const driverName = (name: string) => drivers.data?.find((d) => d.name === name)?.displayName ?? name;
  const sorted = mounts.data ? [...mounts.data].sort((a, b) => a.order - b.order || a.path.localeCompare(b.path)) : [];

  return (
    <>
      <PageHeader
        title="存储挂载"
        description="将 R2、S3、WebDAV、OneDrive 等存储挂载到网盘目录"
        actions={
          <Button size="sm" onClick={() => setEditing("new")} disabled={!drivers.data}>
            <Plus /> 添加挂载
          </Button>
        }
      />
      {mounts.error ? (
        <p className="text-sm text-destructive">{errorMessage(mounts.error)}</p>
      ) : mounts.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : sorted.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">还没有挂载任何存储</p>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>挂载路径</TableHead>
                <TableHead>驱动</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className="hidden md:table-cell">下载方式</TableHead>
                <TableHead className="hidden lg:table-cell">备注</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-mono text-sm">{m.path}</TableCell>
                  <TableCell>{driverName(m.driver)}</TableCell>
                  <TableCell>
                    <StatusBadge mount={m} />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {m.downloadMode === "proxy" ? "代理" : m.downloadMode === "redirect" ? "重定向" : "默认"}
                  </TableCell>
                  <TableCell className="hidden max-w-48 truncate text-muted-foreground lg:table-cell">{m.remark}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="操作">
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setEditing(m)}>
                          <Pencil /> 编辑
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={test.isPending} onSelect={() => test.mutate(m.id)}>
                          <Plug /> 测试连接
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(m)}>
                          <Trash2 /> 删除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <MountFormSheet
        open={editing !== null}
        mount={editing && editing !== "new" ? editing : undefined}
        drivers={drivers.data ?? []}
        pending={save.isPending}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={(input) => save.mutate(input)}
      />
      <ConfirmDialog
        open={!!deleting}
        title="删除挂载？"
        description={`将移除挂载点 ${deleting?.path ?? ""}。存储中的文件不会被删除。`}
        pending={remove.isPending}
        onOpenChange={(o) => !o && setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}
