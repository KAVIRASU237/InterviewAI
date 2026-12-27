"use client";

import { OrgModelSettings } from "@/components/interview/org-model-settings";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { trpc } from "@/lib/trpc/client";
import { useOrg } from "@/components/org-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export default function OrgSettingsGeneralPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { currentOrg } = useOrg();
  const utils = trpc.useUtils();

  const [name, setName] = useState(currentOrg?.name ?? "");

  const updateMutation = trpc.organization.update.useMutation({
    onSuccess: () => {
      toast({ title: "Organization updated" });
      utils.organization.list.invalidate();
    },
    onError: (err) => {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = trpc.organization.delete.useMutation({
    onSuccess: () => {
      toast({ title: "Organization deleted" });
      utils.organization.list.invalidate();
      router.push("/organizations");
    },
    onError: (err) => {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  if (!currentOrg) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        {"No organization selected"}
      </div>
    );
  }

  const isOwner = currentOrg.role === "OWNER";
  const isAdmin = isOwner || currentOrg.role === "ADMIN";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">{"General"}</h2>
        <p className="text-sm text-muted-foreground">
          {"Manage your organization settings."}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{"Organization Name"}</CardTitle>
          <CardDescription>
            {`Your organization is currently named "${currentOrg.name}".`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="orgName">{"Name"}</Label>
            <Input
              id="orgName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!isAdmin}
            />
          </div>
          <Button
            onClick={() => updateMutation.mutate({ id: currentOrg.id, name })}
            disabled={
              updateMutation.isPending ||
              !name.trim() ||
              name === currentOrg.name
            }
          >
            {updateMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {"Save"}
          </Button>
        </CardContent>
      </Card>

      {isAdmin && <OrgModelSettings key={currentOrg.id} id={currentOrg.id} />}
      {isOwner && (
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">
              {"Danger Zone"}
            </CardTitle>
            <CardDescription>
              {"Permanently delete this organization and all its data."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">
                  {"Delete Organization"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {`Delete "${currentOrg.name}"?`}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {"This action is irreversible. All projects, interviews, sessions, and member data will be permanently deleted."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>
                    {"Cancel"}
                  </AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => deleteMutation.mutate({ id: currentOrg.id })}
                  >
                    {deleteMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {"Delete permanently"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
