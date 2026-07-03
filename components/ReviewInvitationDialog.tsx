import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { getRoles } from "@/lib/api/roles";
import { getShelters } from "@/lib/api/shelters";
import axiosInstance from "@/lib/api/interceptor";

interface Props {
  invitation: any;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone: () => void;
}

export function ReviewInvitationDialog({ invitation, open, onOpenChange, onDone }: Props) {
  const [roles, setRoles] = useState<any[]>([]);
  const [shelters, setShelters] = useState<{ id: string; name: string }[]>([]);
  const [roleId, setRoleId] = useState<string>("");
  const [shelterIds, setShelterIds] = useState<string[]>([]);
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !invitation) return;
    setRejectMode(false); setReason(""); setRoleId(""); setShelterIds([]);
    
    getRoles()
      .then((data) => setRoles(data || []))
      .catch((err) => console.error("Failed to load roles:", err));

    getShelters({ noPagination: true, requireCredentials: true })
      .then((res) => {
        const raw = res.data?.data;
        const list: any[] = Array.isArray(raw)
          ? raw
          : Array.isArray((raw as any)?.data)
          ? (raw as any).data
          : [];
        // Filter out non-active facilities
        const activeList = list.filter((s: any) => !s.status || s.status.toLowerCase() === 'active');
        setShelters(activeList);
      })
      .catch((err) => console.error("Failed to load facilities:", err));
  }, [open, invitation]);

  if (!invitation) return null;

  const toggleShelter = (id: string) => {
    setShelterIds((cur) => cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };

  const submit = async (action: "approve" | "reject") => {
    if (action === "approve") {
      if (!roleId) { toast.error("Assign a role"); return; }
      if (shelterIds.length === 0) { toast.error("Assign at least one facility"); return; }
      
      setBusy(true);
      try {
        const selectedRole = roles.find((r) => r.id === roleId);
        const roleName = selectedRole ? selectedRole.name.toLowerCase() : 'staff';
        const facilityId = shelterIds[0] || '';

        try {
          await axiosInstance.post(`/employee-invitations/${invitation.id}/verify`, {
            role: roleId,
            facilityIds: shelterIds,
          });
        } catch (err: any) {
          if (err.response?.status === 404) {
            // Fallback to Option B
            await axiosInstance.post('/employee-invitations/verify', {
              id: invitation.id,
              role: roleId,
              facilityIds: shelterIds,
            });
          } else {
            throw err;
          }
        }

        toast.success("Employee verified and activated successfully!");
        onOpenChange(false);
        onDone();
      } catch (err: any) {
        console.error("Failed to approve verification:", err);
        const errMsg = err.response?.data?.message || err.message || "Failed to verify and activate employee";
        toast.error(errMsg);
      } finally {
        setBusy(false);
      }
    } else {
      setBusy(true);
      try {
        try {
          await axiosInstance.post(`/employee-invitations/${invitation.id}/reject`, {
            rejectionReason: reason || "No reason provided",
          });
        } catch (err: any) {
          if (err.response?.status === 404) {
            // Fallback to Option B
            await axiosInstance.post('/employee-invitations/reject', {
              id: invitation.id,
              rejectionReason: reason || "No reason provided",
            });
          } else {
            throw err;
          }
        }

        toast.success("Invitation rejected successfully");
        onOpenChange(false);
        onDone();
      } catch (err: any) {
        console.error("Failed to reject verification:", err);
        const errMsg = err.response?.data?.message || err.message || "Failed to reject employee verification";
        toast.error(errMsg);
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-[700px] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader><DialogTitle>Review employee verification</DialogTitle></DialogHeader>
        <ScrollArea className="max-h-[60vh]">
          <div className="space-y-4 pr-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-gray-900 dark:text-white">
              <div><Label className="text-muted-foreground">Name</Label><div>{invitation.first_name} {invitation.last_name}</div></div>
              <div><Label className="text-muted-foreground">Email</Label><div>{invitation.invited_email}</div></div>
              <div><Label className="text-muted-foreground">Phone</Label><div>{invitation.mobile ? `${invitation.country_code || ''} ${invitation.mobile}` : ''} {invitation.mobile && invitation.mobile_verified && <Badge className="ml-2">verified</Badge>}</div></div>
              <div>
                <Label className="text-muted-foreground">Status</Label>
                <div>
                  <Badge className={
                    invitation.status === 'approved' || invitation.status === 'verified'
                      ? 'bg-green-150 border-green-500 text-green-700 dark:bg-green-950/30'
                      : invitation.status === 'submitted'
                        ? 'bg-blue-150 border-blue-500 text-blue-700 dark:bg-blue-950/30'
                        : invitation.status === 'rejected'
                          ? 'bg-red-150 border-red-500 text-red-700 dark:bg-red-950/30'
                          : 'bg-yellow-150 border-yellow-500 text-yellow-700 dark:bg-yellow-950/30'
                  }>
                    {invitation.status === 'approved' || invitation.status === 'verified'
                      ? 'Verified'
                      : invitation.status === 'submitted'
                        ? 'Review'
                        : invitation.status.charAt(0).toUpperCase() + invitation.status.slice(1)}
                  </Badge>
                </div>
              </div>
              <div className="sm:col-span-2"><Label className="text-muted-foreground">Address</Label><div>{invitation.address ? `${invitation.address}, ${invitation.city || ''}, ${invitation.state || ''} ${invitation.zipcode || ''}, ${invitation.country || ''}` : ''}</div></div>
            </div>

            {!rejectMode ? (
              <div className="space-y-4 pt-2 border-t border-gray-200 dark:border-gray-700">
                <div>
                  <Label className="text-gray-700 dark:text-gray-300">Assign role</Label>
                  <Select value={roleId} onValueChange={setRoleId}>
                    <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
                    <SelectContent>{roles.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-gray-700 dark:text-gray-300">Assign facilities (one or more)</Label>
                  <div className="border border-gray-200 dark:border-gray-700 rounded-md p-3 max-h-40 overflow-y-auto space-y-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white mt-1.5">
                    {shelters.length === 0 && <p className="text-sm text-muted-foreground">No active facilities available</p>}
                    {shelters.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 p-1 rounded">
                        <Checkbox checked={shelterIds.includes(s.id)} onCheckedChange={() => toggleShelter(s.id)} />
                        {s.name}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                <Label>Reason for rejection (optional)</Label>
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
              </div>
            )}
          </div>
        </ScrollArea>

        <DialogFooter className="flex-col sm:flex-row gap-2 mt-4">
          {!rejectMode ? (
            <>
              <Button variant="outline" onClick={() => setRejectMode(true)} disabled={busy}>
                <XCircle className="w-4 h-4 mr-2" />Reject
              </Button>
              <Button onClick={() => submit("approve")} disabled={busy}>
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <><CheckCircle2 className="w-4 h-4 mr-2" />Verify & activate</>}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setRejectMode(false)} disabled={busy}>Back</Button>
              <Button onClick={() => submit("reject")} disabled={busy} className="bg-red-600 hover:bg-red-700 text-white">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm reject"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
