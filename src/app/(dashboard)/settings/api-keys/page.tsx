"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { API_KEY_PREFIX } from "@/lib/constants";
import { trpc } from "@/lib/trpc/client";
import { Ban, Copy, ExternalLink, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

function maskApiKey(key: string) {
  if (!key.startsWith(API_KEY_PREFIX)) {
    return `${key.slice(0, 8)}...`;
  }
  const secret = key.slice(API_KEY_PREFIX.length);
  return `${API_KEY_PREFIX}${secret.slice(0, 8)}...`;
}

function formatDate(value: string | null, neverLabel: string) {
  if (!value) return neverLabel;
  return new Date(value).toLocaleString("en-US");
}

export default function ApiKeysSettingsPage() {
  const { toast } = useToast();
  const utils = trpc.useUtils();

  const [name, setName] = useState("");
  const [expiresLocal, setExpiresLocal] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  const listQuery = trpc.apiKey.list.useQuery();

  const createMutation = trpc.apiKey.create.useMutation({
    onSuccess: (data) => {
      setRevealedKey(data.key);
      setName("");
      setExpiresLocal("");
      utils.apiKey.list.invalidate();
      toast({
        title: "API key created",
      });
    },
    onError: (err) => {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const revokeMutation = trpc.apiKey.revoke.useMutation({
    onSuccess: () => {
      utils.apiKey.list.invalidate();
      toast({ title: "API key revoked" });
    },
    onError: (err) => {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = trpc.apiKey.delete.useMutation({
    onSuccess: () => {
      utils.apiKey.list.invalidate();
      toast({ title: "API key deleted" });
    },
    onError: (err) => {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const copyKey = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      toast({ title: "Copied to clipboard" });
    } catch {
      toast({
        title: "Could not copy",
        variant: "destructive",
      });
    }
  };

  const keys = listQuery.data ?? [];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold">{"API Keys"}</h2>
        <p className="text-sm text-muted-foreground">
          {"Manage API keys for programmatic access to the InterviewAI API."}
          {" "}
          <Link
            href="/docs/developer-api"
            target="_blank"
            className="inline-flex items-center gap-1 text-primary font-medium underline-offset-4 hover:underline"
          >
            {"View API docs"}
            <ExternalLink className="h-3 w-3" />
          </Link>
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{"Create a new key"}</CardTitle>
          <CardDescription>
            {"Use a distinct name per integration so you can tell them apart."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2 flex-1">
              <Label htmlFor="keyName">{"Name"}</Label>
              <Input
                id="keyName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={"e.g. Production CI"}
              />
            </div>
            <div className="space-y-2 flex-1">
              <Label htmlFor="keyExpires">{"Expires (optional)"}</Label>
              <Input
                id="keyExpires"
                type="datetime-local"
                value={expiresLocal}
                onChange={(e) => setExpiresLocal(e.target.value)}
              />
            </div>
            <Button
              className="shrink-0"
              disabled={createMutation.isPending || !name.trim()}
              onClick={() => {
                const expiresAt =
                  expiresLocal.trim() === ""
                    ? undefined
                    : new Date(expiresLocal).toISOString();
                createMutation.mutate({
                  name: name.trim(),
                  ...(expiresAt ? { expiresAt } : {}),
                });
              }}
            >
              {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {"Create Key"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={revealedKey !== null}
        onOpenChange={(open) => {
          if (!open) setRevealedKey(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{"Save your API key"}</DialogTitle>
            <DialogDescription>
              {"This is the only time the full secret is shown. Copy it now and store it somewhere safe — you will not see it in full again after you close this dialog."}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-md border bg-muted/50 p-3 font-mono text-sm break-all">
            {revealedKey}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => revealedKey && copyKey(revealedKey)}>
              <Copy className="mr-2 h-4 w-4" />
              {"Copy"}
            </Button>
            <Button type="button" onClick={() => setRevealedKey(null)}>
              {"Done"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle>{"Your keys"}</CardTitle>
          <CardDescription>
            {"Revoked keys cannot be used for requests but remain listed until deleted."}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {listQuery.isLoading ? (
            <div className="flex justify-center py-12 text-muted-foreground text-sm">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : keys.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-muted-foreground">
              <p className="mb-3">
                {"No API keys yet. Create one to start integrating with the API."}
              </p>
              <Link
                href="/docs/developer-api"
                className="text-primary font-medium underline-offset-4 hover:underline"
              >
                {"Read the Developer API docs"}
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{"Name"}</TableHead>
                  <TableHead>{"Key"}</TableHead>
                  <TableHead>{"Status"}</TableHead>
                  <TableHead>{"Last used"}</TableHead>
                  <TableHead>{"Created"}</TableHead>
                  <TableHead className="w-[1%] text-right">{"Actions"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {maskApiKey(row.key)}
                    </TableCell>
                    <TableCell>
                      {row.isActive ? (
                        <Badge variant="default">{"Active"}</Badge>
                      ) : (
                        <Badge variant="secondary">{"Revoked"}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                      {formatDate(row.lastUsedAt, "Never")}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                      {formatDate(row.createdAt, "—")}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title={"Copy full key"}
                          onClick={() => copyKey(row.key)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        {row.isActive && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                title={"Revoke"}
                              >
                                <Ban className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  {"Revoke this API key?"}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  {"Requests using this key will fail immediately. You can delete the record later."}
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>{"Cancel"}</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => revokeMutation.mutate({ id: row.id })}
                                  disabled={revokeMutation.isPending}
                                >
                                  {"Revoke"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              title={"Delete"}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>
                                {"Delete this API key?"}
                              </AlertDialogTitle>
                              <AlertDialogDescription>
                                {"This cannot be undone. Anyone with the secret will no longer be able to use it."}
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>{"Cancel"}</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={() => deleteMutation.mutate({ id: row.id })}
                                disabled={deleteMutation.isPending}
                              >
                                {"Delete"}
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
