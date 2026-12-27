"use client";

import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc/client";
import { useProject } from "@/components/project-provider";
import { useOrg } from "@/components/org-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { useRouter } from "next/navigation";

export default function ProjectSettingsGeneralPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { currentProject } = useProject();
  const { currentOrg } = useOrg();
  const utils = trpc.useUtils();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (currentProject) {
      setName(currentProject.name);
      setDescription(currentProject.description ?? "");
    }
  }, [currentProject]);

  const updateMutation = trpc.project.update.useMutation({
    onSuccess: () => {
      toast({ title: "Project updated" });
      utils.project.list.invalidate();
      utils.project.getById.invalidate();
    },
    onError: (err) => {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = trpc.project.delete.useMutation({
    onSuccess: () => {
      toast({ title: "Project deleted" });
      utils.project.list.invalidate();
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

  if (!currentProject) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        {"No project selected"}
      </div>
    );
  }

  const isAdmin = currentOrg?.role === "OWNER" || currentOrg?.role === "ADMIN";

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-semibold">{"General"}</h2>
        <p className="text-sm text-muted-foreground">
          {"Manage your project settings."}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{"Project Name"}</CardTitle>
          <CardDescription>
            {`Your project is currently named "${currentProject.name}".`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="projectName">{"Name"}</Label>
            <Input
              id="projectName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!isAdmin}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="projectDesc">
              {"Description (optional)"}
            </Label>
            <Textarea
              id="projectDesc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                "Brief description of this project..."
              }
              disabled={!isAdmin}
            />
          </div>
          {isAdmin && (
            <Button
              size="sm"
              onClick={() =>
                updateMutation.mutate({
                  id: currentProject.id,
                  name,
                  description: description || undefined,
                })
              }
              disabled={
                updateMutation.isPending ||
                !name.trim() ||
                (name === currentProject.name &&
                  description === (currentProject.description ?? ""))
              }
            >
              {updateMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {"Save"}
            </Button>
          )}
        </CardContent>
      </Card>

      {isAdmin && (
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">
              {"Danger Zone"}
            </CardTitle>
            <CardDescription>
              {"Permanently delete this project. Interviews will lose their project assignment."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  {"Delete Project"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {`Delete "${currentProject.name}"?`}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {"This action is irreversible. All interviews in this project will lose their project assignment."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>
                    {"Cancel"}
                  </AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() =>
                      deleteMutation.mutate({ id: currentProject.id })
                    }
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
