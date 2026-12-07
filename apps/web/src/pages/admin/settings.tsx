import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { infoKey } from "@/hooks/use-auth";
import { api, errorMessage } from "@/lib/api";
import { copyText, s3Url, webdavUrl } from "@/lib/clipboard";
import type { Settings } from "@/lib/types";

const settingsKey = ["admin", "settings"] as const;

export function SettingsPage() {
  const qc = useQueryClient();
  const { data, isPending, error } = useQuery({ queryKey: settingsKey, queryFn: api.admin.settings });
  const [form, setForm] = useState<Settings | null>(null);
  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const save = useMutation({
    mutationFn: (s: Settings) => api.admin.updateSettings(s),
    onSuccess: (s) => {
      qc.setQueryData(settingsKey, s);
      void qc.invalidateQueries({ queryKey: infoKey });
      toast.success("设置已保存");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (error) return <p className="text-sm text-destructive">{errorMessage(error)}</p>;
  if (isPending || !form) return <Skeleton className="h-80 w-full max-w-2xl" />;

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setForm({ ...form, [k]: v });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ ...form, guestBasePath: "/" + form.guestBasePath.split("/").filter(Boolean).join("/") });
  };

  return (
    <>
      <PageHeader title="站点设置" />
      <form onSubmit={submit} className="grid max-w-2xl gap-4">
        <Card>
          <CardHeader>
            <CardTitle>基本</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="site-title">站点名称</Label>
              <Input id="site-title" required value={form.siteTitle} onChange={(e) => set("siteTitle", e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="link-expiry">直链有效期（秒）</Label>
              <Input
                id="link-expiry"
                type="number"
                min={0}
                value={form.linkExpiry}
                onChange={(e) => set("linkExpiry", Math.max(0, Number(e.target.value) || 0))}
              />
              <p className="text-xs text-muted-foreground">签名下载链接的有效时长，0 表示永久有效</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>访客访问</CardTitle>
            <CardDescription>允许未登录用户以只读方式浏览和下载文件</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="guest-enabled">启用访客访问</Label>
              <Switch id="guest-enabled" checked={form.guestEnabled} onCheckedChange={(v) => set("guestEnabled", v)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="guest-base">访客根目录</Label>
              <Input
                id="guest-base"
                disabled={!form.guestEnabled}
                value={form.guestBasePath}
                onChange={(e) => set("guestBasePath", e.target.value)}
                placeholder="/public"
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>WebDAV</CardTitle>
            <CardDescription>
              用 Finder、Windows 资源管理器、rclone、Infuse 等客户端挂载网盘。用户名和密码与网页登录相同，各用户的根目录与权限同样生效。
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="webdav-enabled">启用 WebDAV</Label>
              <Switch id="webdav-enabled" checked={form.webdavEnabled} onCheckedChange={(v) => set("webdavEnabled", v)} />
            </div>
            <div className="grid gap-1.5">
              <Label>WebDAV 地址</Label>
              <div className="flex gap-2">
                <Input readOnly value={webdavUrl()} className="font-mono" disabled={!form.webdavEnabled} />
                <Button type="button" variant="outline" disabled={!form.webdavEnabled} onClick={() => copyText(webdavUrl(), "WebDAV 地址已复制")}>
                  复制
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="grid gap-1">
                <Label htmlFor="webdav-redirect">下载时 302 重定向到存储直链</Label>
                <p className="text-xs text-muted-foreground">
                  节省 Worker 流量；但部分客户端（如 macOS Finder）无法跟随重定向。关闭时由 Worker 中转，兼容性最好。
                </p>
              </div>
              <Switch
                id="webdav-redirect"
                disabled={!form.webdavEnabled}
                checked={form.webdavRedirect}
                onCheckedChange={(v) => set("webdavRedirect", v)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Workers 单个请求体上限 100 MB（Free/Pro 套餐），WebDAV 客户端不会分片，更大的文件请通过网页上传。
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>S3 兼容接口</CardTitle>
            <CardDescription>
              用 rclone、AWS CLI、Cyberduck 等 S3 客户端访问网盘（path-style、SigV4）。用户在「S3 访问密钥」页面自行创建密钥，根目录与权限同样生效。
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="s3-enabled">启用 S3 接口</Label>
              <Switch id="s3-enabled" checked={form.s3Enabled} onCheckedChange={(v) => set("s3Enabled", v)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Endpoint</Label>
              <div className="flex gap-2">
                <Input readOnly value={s3Url()} className="font-mono" disabled={!form.s3Enabled} />
                <Button type="button" variant="outline" disabled={!form.s3Enabled} onClick={() => copyText(s3Url(), "S3 Endpoint 已复制")}>
                  复制
                </Button>
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Bucket</Label>
              <p className="text-xs text-muted-foreground">
                每个 Bucket 对应一个目录，路径相对于各用户的根目录。名称只能包含小写字母、数字、"." 和 "-"（3–63 位）。
              </p>
              {form.s3Buckets.map((b, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    aria-label="Bucket 名称"
                    placeholder="bucket-name"
                    className="w-40 font-mono"
                    value={b.name}
                    disabled={!form.s3Enabled}
                    onChange={(e) => set("s3Buckets", form.s3Buckets.map((x, j) => (j === i ? { ...x, name: e.target.value.toLowerCase() } : x)))}
                  />
                  <Input
                    aria-label="目录"
                    placeholder="/"
                    className="flex-1"
                    value={b.path}
                    disabled={!form.s3Enabled}
                    onChange={(e) => set("s3Buckets", form.s3Buckets.map((x, j) => (j === i ? { ...x, path: e.target.value } : x)))}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="删除 Bucket"
                    disabled={!form.s3Enabled}
                    onClick={() => set("s3Buckets", form.s3Buckets.filter((_, j) => j !== i))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!form.s3Enabled}
                  onClick={() => set("s3Buckets", [...form.s3Buckets, { name: "", path: "/" }])}
                >
                  <Plus /> 添加 Bucket
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              大文件请让客户端使用分片上传（rclone、AWS CLI 默认会）。目标是 R2 或 S3 存储时分片直接写入；其它存储会先暂存在默认 R2 桶中，完成时再整体写入。
            </p>
          </CardContent>
        </Card>
        <div>
          <Button type="submit" disabled={save.isPending}>
            保存设置
          </Button>
        </div>
      </form>
    </>
  );
}
