"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { UserType } from "@/actions/clientCommon";
import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import { fireSwal } from "@/lib/swal";
import { parseWorkforceTab, syncWorkforceToUrl } from "@/helpers/workforceUrlHelper";
import {
  Building2,
  Clock,
  Compass,
  Edit2,
  Info,
  Loader,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
  UserCog,
  CheckCircle,
  HelpCircle,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TH, TR, TD } from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Loading2 from "../../loader2";
import PaginationCard from "@/components/common/PaginationCard";

import {
  getGraceConfigs,
  getCompanyGraceBaseline,
  deleteGraceConfig,
  getGuardGroups,
  deleteGuardGroup,
  previewGracePolicy,
  CompanyGraceBaseline,
  GraceConfigItem,
  GuardGroupItem,
  ResolvedGracePreview,
} from "@/actions/graceConfigAction";
import { sitesList } from "@/actions/siteAction";
import { getGuardList } from "@/actions/authAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";

import { GuardSearchSelect } from "@/components/common/guard/GuardSearchSelect";
import AddEditGraceModal from "./AddEditGraceModal";
import ManageGroupModal from "./ManageGroupModal";
import ManageGroupMembersModal from "./ManageGroupMembersModal";
import { graceText, GraceTranslate } from "./graceText";
import { useServerSearchOptions } from "./useServerSearchOptions";

type GracePersonKind = "guard" | "siteSupervisor";
type GraceWorkforceMode = "employee" | "siteSupervisor";

export default function GraceConfigContainer({
  t,
}: {
  t?: GraceTranslate;
}) {
  const text = (key: string, fallback: string, options?: Record<string, unknown>) =>
    graceText(t, key, fallback, options);
  const params = useParams() as { lng?: string };
  const lng = params?.lng || "en";
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const useStore = useAuthStore();
  const { adminData } = useStore();
  const { permissions } = permissionProvider();
  const canUpdate =
    [UserType.COMPANY].includes(adminData?.userType) ||
    ([UserType.COMPANY_ROLE].includes(adminData?.userType) &&
      permissions.includes("grace_setting_update"));
  /** Top-level split: Employee settings vs Site Supervisor settings (separate company/site defaults). */
  const [workforceMode, setWorkforceMode] = useState<GraceWorkforceMode>(
    () =>
      (parseWorkforceTab(searchParams?.get("workforce")) as GraceWorkforceMode | null) ??
      "employee"
  );
  const assigneeUserType =
    workforceMode === "siteSupervisor" ? UserType.SITE_SUPERVISOR : UserType.GUARD;
  const isSsMode = workforceMode === "siteSupervisor";
  const [activeTab, setActiveTab] = useState("company");

  const [siteSearch, setSiteSearch] = useState("");
  const [guardSearch, setGuardSearch] = useState("");
  const [groupSearch, setGroupSearch] = useState("");
  const [debouncedSiteSearch, setDebouncedSiteSearch] = useState("");
  const [debouncedGuardSearch, setDebouncedGuardSearch] = useState("");
  const [debouncedGroupSearch, setDebouncedGroupSearch] = useState("");
  const [sitePage, setSitePage] = useState(1);
  const [sitePageSize, setSitePageSize] = useState(10);
  const [groupPage, setGroupPage] = useState(1);
  const [groupPageSize, setGroupPageSize] = useState(10);
  const [guardPage, setGuardPage] = useState(1);
  const [guardPageSize, setGuardPageSize] = useState(10);
  const [ssSearch, setSsSearch] = useState("");
  const [debouncedSsSearch, setDebouncedSsSearch] = useState("");
  const [ssPage, setSsPage] = useState(1);
  const [ssPageSize, setSsPageSize] = useState(10);

  const [graceModalState, setGraceModalState] = useState<{
    isOpen: boolean;
    scopeType: "COMPANY" | "SITE" | "GROUP" | "GUARD";
    personKind?: GracePersonKind;
    targetItem?: {
      id: string;
      name?: string;
      lateCheckInTime?: number;
      earlyCheckOutTime?: number;
      configId?: string;
    } | null;
  }>({
    isOpen: false,
    scopeType: "COMPANY",
    personKind: "guard",
    targetItem: null,
  });

  const [groupModalState, setGroupModalState] = useState<{
    isOpen: boolean;
    group?: GuardGroupItem | null;
  }>({
    isOpen: false,
    group: null,
  });

  const [membersModalState, setMembersModalState] = useState<{
    isOpen: boolean;
    group: GuardGroupItem | null;
  }>({
    isOpen: false,
    group: null,
  });

  const [calcGuardId, setCalcGuardId] = useState("");
  const [calcResult, setCalcResult] = useState<ResolvedGracePreview | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const previewPersonKind: GracePersonKind = isSsMode ? "siteSupervisor" : "guard";
  const previewPeople = useServerSearchOptions(
    activeTab === "preview" ? previewPersonKind : null
  );

  useEffect(() => {
    setActiveTab("company");
    setCalcGuardId("");
    setCalcResult(null);
    setGroupPage(1);
    setGroupSearch("");
  }, [workforceMode]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSiteSearch(siteSearch), 300);
    return () => clearTimeout(timer);
  }, [siteSearch]);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedGuardSearch(guardSearch), 300);
    return () => clearTimeout(timer);
  }, [guardSearch]);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedGroupSearch(groupSearch), 300);
    return () => clearTimeout(timer);
  }, [groupSearch]);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSsSearch(ssSearch), 300);
    return () => clearTimeout(timer);
  }, [ssSearch]);

  const loadOrHandleError = async (request: Promise<any>) => {
    const response = await request;
    if (response?.status === 2) {
      handleApiError(response);
      return null;
    }
    return response;
  };

  const refreshGrace = () => {
    queryClient.invalidateQueries(["graceCompanyBaseline"]);
    queryClient.invalidateQueries(["graceSites"]);
    queryClient.invalidateQueries(["graceSiteConfigs"]);
    queryClient.invalidateQueries(["guardGroups"]);
    queryClient.invalidateQueries(["graceGuards"]);
    queryClient.invalidateQueries(["graceGuardConfigs"]);
    queryClient.invalidateQueries(["graceSiteSupervisors"]);
    queryClient.invalidateQueries(["graceSiteSupervisorConfigs"]);
  };

  const { data: baselineData, isLoading: isLoadingBaseline } = useQuery(
    ["graceCompanyBaseline", assigneeUserType],
    () => loadOrHandleError(getCompanyGraceBaseline({ assigneeUserType })),
    { refetchOnWindowFocus: false }
  );
  const baseline: CompanyGraceBaseline | null = baselineData?.data || null;
  const companyUsesFallback = !baseline?.configId || baseline?.sourceType === "DEFAULT";
  const companyMinutes = {
    late: baseline?.lateCheckInTime ?? 15,
    early: baseline?.earlyCheckOutTime ?? 15,
  };

  const { data: sitesData, isLoading: isLoadingSites } = useQuery(
    ["graceSites", sitePage, sitePageSize, debouncedSiteSearch],
    () =>
      loadOrHandleError(
        sitesList({ page: sitePage, limit: sitePageSize, search: debouncedSiteSearch, isPermission: true })
      ),
    { refetchOnWindowFocus: false, enabled: activeTab === "sites", keepPreviousData: true }
  );

  const sites = sitesData?.data || [];
  const siteManagmentIds = sites.map((site: any) => site._id).join(",");
  const { data: siteConfigsData } = useQuery(
    ["graceSiteConfigs", siteManagmentIds, assigneeUserType],
    () =>
      loadOrHandleError(
        getGraceConfigs({ siteManagmentIds, limit: sitePageSize, assigneeUserType })
      ),
    { refetchOnWindowFocus: false, enabled: activeTab === "sites" && Boolean(siteManagmentIds) }
  );

  const { data: guardGroupsData, isLoading: isLoadingGroups } = useQuery(
    ["guardGroups", groupPage, groupPageSize, debouncedGroupSearch, assigneeUserType],
    () =>
      loadOrHandleError(
        getGuardGroups({
          page: groupPage,
          limit: groupPageSize,
          search: debouncedGroupSearch,
          assigneeUserType,
        })
      ),
    { refetchOnWindowFocus: false, enabled: activeTab === "groups", keepPreviousData: true }
  );

  const { data: guardsData, isLoading: isLoadingGuards } = useQuery(
    ["graceGuards", guardPage, guardPageSize, debouncedGuardSearch],
    () =>
      loadOrHandleError(
        getGuardList({ page: guardPage, limit: guardPageSize, search: debouncedGuardSearch, isPermission: true })
      ),
    { refetchOnWindowFocus: false, enabled: activeTab === "guards", keepPreviousData: true }
  );

  const guards = guardsData?.data || [];
  const guardIds = guards.map((guard: any) => guard._id).join(",");
  const { data: guardConfigsData } = useQuery(
    ["graceGuardConfigs", guardIds, assigneeUserType],
    () =>
      loadOrHandleError(
        getGraceConfigs({ guardIds, limit: guardPageSize, assigneeUserType })
      ),
    { refetchOnWindowFocus: false, enabled: activeTab === "guards" && Boolean(guardIds) }
  );

  const { data: siteSupervisorsData, isLoading: isLoadingSiteSupervisors } = useQuery(
    ["graceSiteSupervisors", ssPage, ssPageSize, debouncedSsSearch],
    () =>
      loadOrHandleError(
        siteSupervisorList({
          page: ssPage,
          limit: ssPageSize,
          search: debouncedSsSearch,
          isActive: "1",
          isPermission: true,
        })
      ),
    {
      refetchOnWindowFocus: false,
      enabled: activeTab === "siteSupervisors",
      keepPreviousData: true,
    }
  );

  const siteSupervisors = siteSupervisorsData?.data || [];
  const siteSupervisorIds = siteSupervisors.map((person: any) => person._id).join(",");
  const { data: siteSupervisorConfigsData } = useQuery(
    ["graceSiteSupervisorConfigs", siteSupervisorIds, assigneeUserType],
    () =>
      loadOrHandleError(
        getGraceConfigs({
          guardIds: siteSupervisorIds,
          limit: ssPageSize,
          assigneeUserType,
        })
      ),
    {
      refetchOnWindowFocus: false,
      enabled: activeTab === "siteSupervisors" && Boolean(siteSupervisorIds),
    }
  );

  const groups: GuardGroupItem[] = guardGroupsData?.data || [];
  const siteTotal = Number(sitesData?.meta?.total || 0);
  const groupTotal = Number(guardGroupsData?.meta?.total || 0);
  const guardTotal = Number(guardsData?.meta?.total || 0);
  const siteSupervisorTotal = Number(siteSupervisorsData?.meta?.total || 0);

  const siteConfigsMap = useMemo(() => {
    const map = new Map<string, GraceConfigItem>();
    (siteConfigsData?.data || [])
      .filter((config: GraceConfigItem) => config.scopeType === "SITE" && config.siteManagmentId?._id)
      .forEach((config: GraceConfigItem) => map.set(config.siteManagmentId!._id, config));
    return map;
  }, [siteConfigsData]);

  const guardConfigsMap = useMemo(() => {
    const map = new Map<string, GraceConfigItem>();
    (guardConfigsData?.data || [])
      .filter((config: GraceConfigItem) => config.scopeType === "GUARD" && config.guardId?._id)
      .forEach((config: GraceConfigItem) => map.set(config.guardId!._id, config));
    return map;
  }, [guardConfigsData]);

  const siteSupervisorConfigsMap = useMemo(() => {
    const map = new Map<string, GraceConfigItem>();
    (siteSupervisorConfigsData?.data || [])
      .filter((config: GraceConfigItem) => config.scopeType === "GUARD" && config.guardId?._id)
      .forEach((config: GraceConfigItem) => map.set(config.guardId!._id, config));
    return map;
  }, [siteSupervisorConfigsData]);

  const { mutateAsync: removeOverride } = useMutation((configId: string) => deleteGraceConfig(configId));
  const { mutateAsync: removeGroup } = useMutation((groupId: string) => deleteGuardGroup(groupId));
  const handleDeleteOverride = (configId: string, targetName: string) => {
    fireSwal({
      title: text("remove_override_title", "Remove Grace Override?"),
      html: text(
        "remove_override_html",
        "Removing the override for <b>{{name}}</b> will cause attendance to inherit from the parent level (group, site, or company default).",
        { name: targetName }
      ),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: text("yes_remove", "Yes, Remove Override"),
      cancelButtonText: text("cancel", "Cancel"),
    }).then(async (result) => {
      if (result.isConfirmed) {
        const res = await removeOverride(configId);
        if (res?.status === 2 || res?.error) {
          handleApiError(res);
        } else {
          toast.success(text("override_removed", "Override removed. Policy now inherits from the parent level."));
          refreshGrace();
        }
      }
    });
  };

  const handleDeleteGroup = (groupId: string, groupName: string) => {
    fireSwal({
      title: text("delete_group_title", "Delete Group \"{{name}}\"?", { name: groupName }),
      text: text(
        "delete_group_text",
        "This group and its member assignments will be deleted. Any group-level grace override will revert to site or company defaults."
      ),
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: text("yes_delete_group", "Yes, Delete Group"),
      cancelButtonText: text("cancel", "Cancel"),
    }).then(async (result) => {
      if (result.isConfirmed) {
        const res = await removeGroup(groupId);
        if (res?.status === 2 || res?.error) {
          handleApiError(res);
        } else {
          toast.success(text("group_deleted", "Employee group deleted successfully."));
          refreshGrace();
        }
      }
    });
  };

  const handleCalculatePolicy = async () => {
    if (!calcGuardId) {
      toast.error(
        isSsMode
          ? text("select_ss_first", "Please select a site supervisor to calculate the policy.")
          : text("select_guard_first", "Please select an employee to calculate the policy.")
      );
      return;
    }
    setIsCalculating(true);
    try {
      const res = await previewGracePolicy(calcGuardId);
      if (res?.status === 2 || res?.error) {
        handleApiError(res);
      } else if (res?.data) {
        setCalcResult(res.data);
      } else {
        toast.error(text("preview_failed", "Failed to calculate policy preview."));
      }
    } catch (err: any) {
      toast.error(err.message || text("error_generic", "An error occurred."));
    } finally {
      setIsCalculating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={workforceMode}
          onValueChange={(value) => {
            const next = value as GraceWorkforceMode;
            setWorkforceMode(next);
            syncWorkforceToUrl(router, searchParams, next);
          }}
        >
          <TabsList className="h-auto w-full justify-start gap-1 p-1 sm:w-auto">
            <TabsTrigger value="employee" className="gap-2">
              <Shield className="h-4 w-4" /> {text("mode_employees", "Employees")}
            </TabsTrigger>
            <TabsTrigger value="siteSupervisor" className="gap-2">
              <UserCog className="h-4 w-4" />{" "}
              {text("mode_site_supervisors", "Site Supervisors")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Badge variant="lightPrimary" className="w-fit shrink-0">
          <Clock className="me-1.5 h-3.5 w-3.5" />
          {text("cascade_badge", "Cascading resolution")}
        </Badge>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          {isSsMode
            ? text(
                "banner_ss",
                "Site Supervisor settings are separate from Employees. Most specific wins: individual site supervisor, then site supervisor group, then the site on their schedule, then this track's company default."
              )
            : text(
                "banner_employee",
                "Employee settings are separate from Site Supervisors. Most specific wins: individual employee, then employee group, then the site on their schedule, then this track's company default."
              )}
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 p-1">
          <TabsTrigger value="company" className="gap-2">
            <Building2 className="h-4 w-4" /> {text("tab_company", "Company")}
          </TabsTrigger>
          <TabsTrigger value="sites" className="gap-2">
            <Compass className="h-4 w-4" /> {text("tab_sites", "Sites")}
          </TabsTrigger>
          <TabsTrigger value="groups" className="gap-2">
            <Users className="h-4 w-4" /> {text("tab_groups", "Groups")}
          </TabsTrigger>
          {!isSsMode && (
            <TabsTrigger value="guards" className="gap-2">
              <Shield className="h-4 w-4" /> {text("tab_guards", "Employees")}
            </TabsTrigger>
          )}
          {isSsMode && (
            <TabsTrigger value="siteSupervisors" className="gap-2">
              <UserCog className="h-4 w-4" />{" "}
              {text("tab_site_supervisors", "Site Supervisors")}
            </TabsTrigger>
          )}
          <TabsTrigger value="preview" className="gap-2">
            <HelpCircle className="h-4 w-4" /> {text("tab_preview", "Preview")}
          </TabsTrigger>
        </TabsList>

        {/* ----------------- TAB 1: COMPANY DEFAULT ----------------- */}
        <TabsContent value="company" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <CardTitle className="text-lg">
                    {isSsMode
                      ? text(
                          "company_title_ss",
                          "Company Default Grace (Site Supervisors)"
                        )
                      : text("company_title", "Company-Wide Default Grace Periods")}
                  </CardTitle>
                  <CardDescription>
                    {companyUsesFallback
                      ? text(
                          "company_fallback_description",
                          "No company grace has been saved. The numbers below are only the system fallback until you save a company default."
                        )
                      : isSsMode
                        ? text(
                            "company_description_ss",
                            "These minutes apply to site supervisors unless a site or individual site supervisor override exists."
                          )
                        : text(
                            "company_description",
                            "These minutes apply to every shift and employee unless a site, group, or employee override exists."
                          )}
                  </CardDescription>
                </div>
                {canUpdate && (
                <Button
                  size="sm"
                  className="shrink-0 gap-2"
                  onClick={() =>
                    setGraceModalState({
                      isOpen: true,
                      scopeType: "COMPANY",
                      personKind: isSsMode ? "siteSupervisor" : "guard",
                      targetItem: {
                        id: "company",
                        lateCheckInTime: companyMinutes.late,
                        earlyCheckOutTime: companyMinutes.early,
                        configId: baseline?.configId || undefined,
                      },
                    })
                  }
                >
                  <Edit2 className="h-4 w-4" />
                  {baseline?.configId
                    ? text("edit_default", "Edit Default Policy")
                    : text("set_default", "Set Company Default")}
                </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingBaseline ? (
                <div className="flex justify-center py-10"><Loading2 /></div>
              ) : (
              <div className="space-y-4">
              {companyUsesFallback && (
                <p className="rounded-lg border border-border bg-accent/10 px-3 py-2 text-sm text-foreground">
                  {text(
                    "fallback_note",
                    "No company grace has been saved. 15 and 15 are only the system fallback until you save a company default."
                  )}
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <MetricTile
                  label={text("late_label", "Late Check-In Grace")}
                  minutes={companyMinutes.late}
                  unit={text("minutes", "minutes")}
                  hint={text("late_hint", "Check-ins after shift start within this period are not counted late.")}
                />
                <MetricTile
                  label={text("early_label", "Early Check-Out Grace")}
                  minutes={companyMinutes.early}
                  unit={text("minutes", "minutes")}
                  hint={text("early_hint", "Check-outs before shift end within this period do not count as early.")}
                />
              </div>
              </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ----------------- TAB 2: SITE OVERRIDES ----------------- */}
        <TabsContent value="sites" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <CardTitle className="text-lg">
                    {isSsMode
                      ? text("sites_title_ss", "Site Grace Overrides (Site Supervisors)")
                      : text("sites_title", "Site-Level Grace Overrides")}
                  </CardTitle>
                  <CardDescription>
                    {isSsMode
                      ? text(
                          "sites_description_ss",
                          "Custom grace rules for a site, for site supervisors only. An individual site supervisor override still takes priority."
                        )
                      : text(
                          "sites_description",
                          "Custom grace rules for a site. An employee or group override still takes priority."
                        )}
                  </CardDescription>
                </div>
                {canUpdate && (
                <Button
                  size="sm"
                  className="shrink-0 gap-2"
                  onClick={() =>
                    setGraceModalState({
                      isOpen: true,
                      scopeType: "SITE",
                      personKind: isSsMode ? "siteSupervisor" : "guard",
                      targetItem: null,
                    })
                  }
                >
                  <Plus className="h-4 w-4" /> {text("add_site_override", "Add Site Override")}
                </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <FilterSearch
                placeholder={text("search_sites", "Search sites...")}
                value={siteSearch}
                onChange={(value) => {
                  setSiteSearch(value);
                  setSitePage(1);
                }}
              />

              <div className="overflow-auto rounded-xl border border-border">
                <Table>
                  <THead>
                    <TR>
                      <TH>{text("site_name", "Site Name")}</TH>
                      <TH>{text("status", "Status")}</TH>
                      <TH>{text("late_grace", "Late Grace")}</TH>
                      <TH>{text("early_checkout", "Early Checkout")}</TH>
                      <TH className="text-end">{text("actions", "Actions")}</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {isLoadingSites && sites.length === 0 && (
                      <TR>
                        <TD colSpan={5} className="py-10 text-center"><Loading2 /></TD>
                      </TR>
                    )}
                    {sites.map((site: any) => {
                        const override = siteConfigsMap.get(site._id);
                        return (
                          <TR key={site._id}>
                            <TD className="font-medium text-foreground">{site.name}</TD>
                            <TD>
                              {override ? (
                                <Badge variant="lightPrimary">{text("override", "Override")}</Badge>
                              ) : (
                                <Badge variant="lightGray">
                                  {companyUsesFallback
                                    ? text("system_fallback", "System fallback")
                                    : text("company_default", "Company default")}
                                </Badge>
                              )}
                            </TD>
                            <TD className="font-medium text-foreground">
                              {override ? `${override.lateCheckInTime} ${text("min", "min")}` : `${companyMinutes.late} ${text("min", "min")}`}
                            </TD>
                            <TD className="font-medium text-foreground">
                              {override ? `${override.earlyCheckOutTime} ${text("min", "min")}` : `${companyMinutes.early} ${text("min", "min")}`}
                            </TD>
                            <TD>
                              {canUpdate && (
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {override ? (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 gap-1"
                                    onClick={() =>
                                      setGraceModalState({
                                        isOpen: true,
                                        scopeType: "SITE",
                                        personKind: isSsMode ? "siteSupervisor" : "guard",
                                        targetItem: {
                                          id: site._id,
                                          name: site.name,
                                          lateCheckInTime: override.lateCheckInTime,
                                          earlyCheckOutTime: override.earlyCheckOutTime,
                                          configId: override._id,
                                        },
                                      })
                                    }
                                  >
                                    <Edit2 className="h-3.5 w-3.5" /> {text("edit", "Edit")}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="lightDanger"
                                    className="h-8 gap-1 dark:bg-red-500/15 dark:text-red-300"
                                    onClick={() => handleDeleteOverride(override._id, site.name)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" /> {text("remove", "Remove")}
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="lightPrimary"
                                  className="h-8 gap-1"
                                  onClick={() =>
                                    setGraceModalState({
                                      isOpen: true,
                                      scopeType: "SITE",
                                      personKind: isSsMode ? "siteSupervisor" : "guard",
                                      targetItem: {
                                        id: site._id,
                                        name: site.name,
                                        lateCheckInTime: companyMinutes.late,
                                        earlyCheckOutTime: companyMinutes.early,
                                      },
                                    })
                                  }
                                >
                                  <Plus className="h-3.5 w-3.5" /> {text("override", "Override")}
                                </Button>
                              )}
                              </div>
                              )}
                            </TD>
                          </TR>
                        );
                      })}
                    {sites.length === 0 && !isLoadingSites && (
                      <TR>
                        <TD colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                          {text("no_sites", "No sites match your search.")}
                        </TD>
                      </TR>
                    )}
                  </TBody>
                </Table>
              </div>
              <ListPagination
                page={sitePage}
                pageSize={sitePageSize}
                total={siteTotal}
                totalPages={Math.max(1, Math.ceil(siteTotal / sitePageSize))}
                lng={lng}
                rowsLabel={text("rows_per_page", "Rows per page")}
                onPageChange={setSitePage}
                onPageSizeChange={(size) => {
                  setSitePageSize(size);
                  setSitePage(1);
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ----------------- TAB 3: GUARD GROUPS ----------------- */}
        <TabsContent value="groups" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <CardTitle className="text-lg">
                    {isSsMode
                      ? text("ss_groups_title", "Site Supervisor Groups")
                      : text("groups_title", "Employee Groups")}
                  </CardTitle>
                  <CardDescription>
                    {isSsMode
                      ? text(
                          "ss_groups_description",
                          "Group site supervisors that share the same grace rule. Each site supervisor can belong to one group."
                        )
                      : text(
                          "groups_description",
                          "Group employees that share the same grace rule. Each employee can belong to one group."
                        )}
                  </CardDescription>
                </div>
                {canUpdate && (
                <Button
                  size="sm"
                  className="shrink-0 gap-2"
                  onClick={() => setGroupModalState({ isOpen: true, group: null })}
                >
                  <Plus className="h-4 w-4" />{" "}
                  {isSsMode
                    ? text("create_ss_group", "Create Site Supervisor Group")
                    : text("create_guard_group", "Create Employee Group")}
                </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <FilterSearch
                placeholder={text("search_groups", "Search groups...")}
                value={groupSearch}
                onChange={(value) => {
                  setGroupSearch(value);
                  setGroupPage(1);
                }}
              />

              {!debouncedGroupSearch && groupTotal === 0 && !isLoadingGroups ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center">
                  <Users className="mx-auto mb-3 h-12 w-12 text-muted-foreground/50" />
                  <h3 className="text-base font-semibold text-foreground">
                    {isSsMode
                      ? text("no_ss_groups_title", "No site supervisor groups created yet")
                      : text("no_groups_title", "No employee groups created yet")}
                  </h3>
                  <p className="mb-4 mt-1 text-sm text-muted-foreground">
                    {isSsMode
                      ? text(
                          "no_ss_groups_text",
                          "Create a group to apply one grace policy to a team of site supervisors."
                        )
                      : text(
                          "no_groups_text",
                          "Create a group to apply one grace policy to a team of employees."
                        )}
                  </p>
                  {canUpdate && (
                  <Button
                    size="sm"
                    onClick={() => setGroupModalState({ isOpen: true, group: null })}
                  >
                    <Plus className="me-1.5 h-4 w-4" /> {text("create_first_group", "Create First Group")}
                  </Button>
                  )}
                </div>
              ) : (
                <>
                <div className="overflow-auto rounded-xl border border-border">
                  <Table>
                    <THead>
                      <TR>
                        <TH>{text("group_name", "Group Name")}</TH>
                        <TH>{text("members", "Members")}</TH>
                        <TH>{text("grace_override", "Grace Override")}</TH>
                        <TH className="text-end">{text("actions", "Actions")}</TH>
                      </TR>
                    </THead>
                    <TBody>
                      {isLoadingGroups && groups.length === 0 && (
                        <TR>
                          <TD colSpan={4} className="py-10 text-center"><Loading2 /></TD>
                        </TR>
                      )}
                      {groups.map((grp) => {
                          const grace = grp.graceConfig;
                          return (
                            <TR key={grp._id}>
                              <TD>
                                <div className="text-sm font-semibold text-foreground">{grp.name}</div>
                                {grp.description && (
                                  <div className="text-xs text-muted-foreground">{grp.description}</div>
                                )}
                              </TD>
                              <TD>
                                <Badge variant="lightGray" className="gap-1">
                                  <Users className="h-3 w-3" />
                                  {grp.memberCount}
                                </Badge>
                              </TD>
                              <TD>
                                {grace ? (
                                  <Badge variant="lightPrimary">
                                    {text("late_early", "Late {{late}} min · Early {{early}} min", {
                                      late: grace.lateCheckInTime,
                                      early: grace.earlyCheckOutTime,
                                    })}
                                  </Badge>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    {companyUsesFallback
                                      ? text("inherits_fallback", "Inherits the site rule or the system fallback")
                                      : text("inherits_parent", "Inherits site or company default")}
                                  </span>
                                )}
                              </TD>
                              <TD>
                                {canUpdate && (
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 gap-1"
                                  onClick={() => setMembersModalState({ isOpen: true, group: grp })}
                                >
                                  <Users className="h-3.5 w-3.5" /> {text("members", "Members")}
                                </Button>

                                <Button
                                  size="sm"
                                  variant="lightPrimary"
                                  className="h-8 gap-1"
                                  onClick={() =>
                                    setGraceModalState({
                                      isOpen: true,
                                      scopeType: "GROUP",
                                      targetItem: {
                                        id: grp._id,
                                        name: grp.name,
                                        lateCheckInTime: grace?.lateCheckInTime ?? companyMinutes.late,
                                        earlyCheckOutTime: grace?.earlyCheckOutTime ?? companyMinutes.early,
                                        configId: grace?._id,
                                      },
                                    })
                                  }
                                >
                                  <Clock className="h-3.5 w-3.5" />
                                  {grace ? text("edit_grace", "Edit Grace") : text("set_grace", "Set Grace")}
                                </Button>

                                {grace && (
                                  <Button
                                    size="sm"
                                    variant="lightDanger"
                                    className="h-8 dark:bg-red-500/15 dark:text-red-300"
                                    onClick={() => handleDeleteOverride(grace._id, `${grp.name} Group Override`)}
                                  >
                                    {text("reset", "Reset")}
                                  </Button>
                                )}

                                <Button
                                  size="icon-sm"
                                  variant="outline"
                                  title={text("edit_group", "Edit group")}
                                  onClick={() => setGroupModalState({ isOpen: true, group: grp })}
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>

                                <Button
                                  size="icon-sm"
                                  variant="lightDanger"
                                  className="dark:bg-red-500/15 dark:text-red-300"
                                  title={text("delete_group", "Delete group")}
                                  onClick={() => handleDeleteGroup(grp._id, grp.name)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                                </div>
                                )}
                              </TD>
                            </TR>
                          );
                        })}
                      {groups.length === 0 && !isLoadingGroups && (
                        <TR>
                          <TD colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                            {text("no_groups_match", "No groups match your search.")}
                          </TD>
                        </TR>
                      )}
                    </TBody>
                  </Table>
                </div>
                <ListPagination
                  page={groupPage}
                  pageSize={groupPageSize}
                  total={groupTotal}
                  totalPages={Math.max(1, Math.ceil(groupTotal / groupPageSize))}
                  lng={lng}
                rowsLabel={text("rows_per_page", "Rows per page")}
                  onPageChange={setGroupPage}
                  onPageSizeChange={(size) => {
                    setGroupPageSize(size);
                    setGroupPage(1);
                  }}
                />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ----------------- TAB 4: INDIVIDUAL GUARD OVERRIDES ----------------- */}
        <TabsContent value="guards" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <CardTitle className="text-lg">{text("guards_title", "Individual Employee Overrides")}</CardTitle>
                  <CardDescription>
                    {text("guards_description", "An employee override has the highest priority and replaces group, site, and company rules.")}
                  </CardDescription>
                </div>
                {canUpdate && (
                <Button
                  size="sm"
                  className="shrink-0 gap-2"
                  onClick={() =>
                    setGraceModalState({
                      isOpen: true,
                      scopeType: "GUARD",
                      personKind: "guard",
                      targetItem: null,
                    })
                  }
                >
                  <Plus className="h-4 w-4" /> {text("add_guard_override", "Add Employee Override")}
                </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <FilterSearch
                placeholder={text("search_guards", "Search employees...")}
                value={guardSearch}
                onChange={(value) => {
                  setGuardSearch(value);
                  setGuardPage(1);
                }}
              />

              <div className="overflow-auto rounded-xl border border-border">
                <Table>
                  <THead>
                    <TR>
                      <TH>{text("guard_name", "Employee Name")}</TH>
                      <TH>{text("status", "Status")}</TH>
                      <TH>{text("late_grace", "Late Grace")}</TH>
                      <TH>{text("early_checkout", "Early Checkout")}</TH>
                      <TH className="text-end">{text("actions", "Actions")}</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {isLoadingGuards && guards.length === 0 && (
                      <TR>
                        <TD colSpan={5} className="py-10 text-center"><Loading2 /></TD>
                      </TR>
                    )}
                    {guards.map((guard: any) => {
                        const override = guardConfigsMap.get(guard._id);
                        return (
                          <TR key={guard._id}>
                            <TD>
                              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                                <span>{guard.name}</span>
                                {guard.guardNumber && (
                                  <Badge variant="lightGray" size="sm" className="text-[10px]">
                                    #{guard.guardNumber}
                                  </Badge>
                                )}
                              </div>
                              {guard.email && <div className="text-xs text-muted-foreground">{guard.email}</div>}
                            </TD>
                            <TD>
                              {override ? (
                                <Badge
                                  variant="lightSuccess"
                                  className="dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                                >
                                  {text("guard_override_badge", "Employee override")}
                                </Badge>
                              ) : (
                                <Badge variant="lightGray">{text("inherited", "Inherited")}</Badge>
                              )}
                            </TD>
                            <TD className="font-medium text-foreground">
                              {override ? `${override.lateCheckInTime} ${text("min", "min")}` : text("inherited", "Inherited")}
                            </TD>
                            <TD className="font-medium text-foreground">
                              {override ? `${override.earlyCheckOutTime} ${text("min", "min")}` : text("inherited", "Inherited")}
                            </TD>
                            <TD>
                              {canUpdate && (
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {override ? (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 gap-1"
                                    onClick={() =>
                                      setGraceModalState({
                                        isOpen: true,
                                        scopeType: "GUARD",
                                        personKind: "guard",
                                        targetItem: {
                                          id: guard._id,
                                          name: guard.name,
                                          lateCheckInTime: override.lateCheckInTime,
                                          earlyCheckOutTime: override.earlyCheckOutTime,
                                          configId: override._id,
                                        },
                                      })
                                    }
                                  >
                                    <Edit2 className="h-3.5 w-3.5" /> {text("edit", "Edit")}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="lightDanger"
                                    className="h-8 gap-1 dark:bg-red-500/15 dark:text-red-300"
                                    onClick={() => handleDeleteOverride(override._id, guard.name)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" /> {text("remove", "Remove")}
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="lightPrimary"
                                  className="h-8 gap-1"
                                  onClick={() =>
                                    setGraceModalState({
                                      isOpen: true,
                                      scopeType: "GUARD",
                                      personKind: "guard",
                                      targetItem: {
                                        id: guard._id,
                                        name: guard.name,
                                        lateCheckInTime: companyMinutes.late,
                                        earlyCheckOutTime: companyMinutes.early,
                                      },
                                    })
                                  }
                                >
                                  <Plus className="h-3.5 w-3.5" /> {text("override", "Override")}
                                </Button>
                              )}
                              </div>
                              )}
                            </TD>
                          </TR>
                        );
                      })}
                    {guards.length === 0 && !isLoadingGuards && (
                      <TR>
                        <TD colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                          {text("no_guards", "No employees match your search.")}
                        </TD>
                      </TR>
                    )}
                  </TBody>
                </Table>
              </div>
              <ListPagination
                page={guardPage}
                pageSize={guardPageSize}
                total={guardTotal}
                totalPages={Math.max(1, Math.ceil(guardTotal / guardPageSize))}
                lng={lng}
                rowsLabel={text("rows_per_page", "Rows per page")}
                onPageChange={setGuardPage}
                onPageSizeChange={(size) => {
                  setGuardPageSize(size);
                  setGuardPage(1);
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ----------------- TAB: SITE SUPERVISOR OVERRIDES ----------------- */}
        <TabsContent value="siteSupervisors" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <CardTitle className="text-lg">
                    {text("ss_title", "Individual Site Supervisor Overrides")}
                  </CardTitle>
                  <CardDescription>
                    {text(
                      "ss_description",
                      "A site supervisor override has the highest priority and replaces group, site, and company rules."
                    )}
                  </CardDescription>
                </div>
                {canUpdate && (
                  <Button
                    size="sm"
                    className="shrink-0 gap-2"
                    onClick={() =>
                      setGraceModalState({
                        isOpen: true,
                        scopeType: "GUARD",
                        personKind: "siteSupervisor",
                        targetItem: null,
                      })
                    }
                  >
                    <Plus className="h-4 w-4" />{" "}
                    {text("add_ss_override", "Add Site Supervisor Override")}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <FilterSearch
                placeholder={text("search_ss", "Search site supervisors...")}
                value={ssSearch}
                onChange={(value) => {
                  setSsSearch(value);
                  setSsPage(1);
                }}
              />

              <div className="overflow-auto rounded-xl border border-border">
                <Table>
                  <THead>
                    <TR>
                      <TH>{text("ss_name", "Site Supervisor Name")}</TH>
                      <TH>{text("status", "Status")}</TH>
                      <TH>{text("late_grace", "Late Grace")}</TH>
                      <TH>{text("early_checkout", "Early Checkout")}</TH>
                      <TH className="text-end">{text("actions", "Actions")}</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {isLoadingSiteSupervisors && siteSupervisors.length === 0 && (
                      <TR>
                        <TD colSpan={5} className="py-10 text-center">
                          <Loading2 />
                        </TD>
                      </TR>
                    )}
                    {siteSupervisors.map((person: any) => {
                      const override = siteSupervisorConfigsMap.get(person._id);
                      return (
                        <TR key={person._id}>
                          <TD>
                            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                              <span>{person.name}</span>
                              {person.supervisorNumber && (
                                <Badge variant="lightGray" size="sm" className="text-[10px]">
                                  #{person.supervisorNumber}
                                </Badge>
                              )}
                            </div>
                            {person.email && (
                              <div className="text-xs text-muted-foreground">{person.email}</div>
                            )}
                          </TD>
                          <TD>
                            {override ? (
                              <Badge
                                variant="lightSuccess"
                                className="dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                              >
                                {text("ss_override_badge", "Site Supervisor override")}
                              </Badge>
                            ) : (
                              <Badge variant="lightGray">{text("inherited", "Inherited")}</Badge>
                            )}
                          </TD>
                          <TD className="font-medium text-foreground">
                            {override
                              ? `${override.lateCheckInTime} ${text("min", "min")}`
                              : text("inherited", "Inherited")}
                          </TD>
                          <TD className="font-medium text-foreground">
                            {override
                              ? `${override.earlyCheckOutTime} ${text("min", "min")}`
                              : text("inherited", "Inherited")}
                          </TD>
                          <TD>
                            {canUpdate && (
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                {override ? (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-8 gap-1"
                                      onClick={() =>
                                        setGraceModalState({
                                          isOpen: true,
                                          scopeType: "GUARD",
                                          personKind: "siteSupervisor",
                                          targetItem: {
                                            id: person._id,
                                            name: person.name,
                                            lateCheckInTime: override.lateCheckInTime,
                                            earlyCheckOutTime: override.earlyCheckOutTime,
                                            configId: override._id,
                                          },
                                        })
                                      }
                                    >
                                      <Edit2 className="h-3.5 w-3.5" /> {text("edit", "Edit")}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="lightDanger"
                                      className="h-8 gap-1 dark:bg-red-500/15 dark:text-red-300"
                                      onClick={() =>
                                        handleDeleteOverride(override._id, person.name)
                                      }
                                    >
                                      <Trash2 className="h-3.5 w-3.5" /> {text("remove", "Remove")}
                                    </Button>
                                  </>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="lightPrimary"
                                    className="h-8 gap-1"
                                    onClick={() =>
                                      setGraceModalState({
                                        isOpen: true,
                                        scopeType: "GUARD",
                                        personKind: "siteSupervisor",
                                        targetItem: {
                                          id: person._id,
                                          name: person.name,
                                          lateCheckInTime: companyMinutes.late,
                                          earlyCheckOutTime: companyMinutes.early,
                                        },
                                      })
                                    }
                                  >
                                    <Plus className="h-3.5 w-3.5" /> {text("override", "Override")}
                                  </Button>
                                )}
                              </div>
                            )}
                          </TD>
                        </TR>
                      );
                    })}
                    {siteSupervisors.length === 0 && !isLoadingSiteSupervisors && (
                      <TR>
                        <TD
                          colSpan={5}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          {text("no_ss", "No site supervisors match your search.")}
                        </TD>
                      </TR>
                    )}
                  </TBody>
                </Table>
              </div>
              <ListPagination
                page={ssPage}
                pageSize={ssPageSize}
                total={siteSupervisorTotal}
                totalPages={Math.max(1, Math.ceil(siteSupervisorTotal / ssPageSize))}
                lng={lng}
                rowsLabel={text("rows_per_page", "Rows per page")}
                onPageChange={setSsPage}
                onPageSizeChange={(size) => {
                  setSsPageSize(size);
                  setSsPage(1);
                }}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ----------------- TAB: POLICY CALCULATOR / PREVIEW ----------------- */}
        <TabsContent value="preview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{text("preview_title", "Policy Preview")}</CardTitle>
              <CardDescription>
                {isSsMode
                  ? text(
                      "preview_description_ss",
                      "Choose a site supervisor to see the grace minutes they will receive on today's schedule (Site Supervisor settings track)."
                    )
                  : text(
                      "preview_description",
                      "Choose an employee to see the grace minutes that employee will receive on today's schedule."
                    )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="max-w-md space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  {isSsMode
                    ? text("site_supervisor", "Site Supervisor")
                    : text("guard", "Employee")}
                </label>
                <GuardSearchSelect
                  guards={previewPeople.options}
                  value={calcGuardId}
                  onChange={(personId) => {
                    setCalcGuardId(personId);
                    setCalcResult(null);
                  }}
                  placeholder={
                    isSsMode
                      ? text("choose_ss", "Choose a site supervisor")
                      : text("choose_guard", "Choose an employee")
                  }
                  searchPlaceholder={
                    isSsMode
                      ? text("search_ss_picker", "Search by name or email")
                      : text("search_guard", "Search by name, email, or badge number")
                  }
                  noResultsText={
                    isSsMode
                      ? text("no_ss_found", "No site supervisors found")
                      : text("no_guards_found", "No employees found")
                  }
                  containerClassName="w-full"
                  triggerClassName="w-full"
                  remote
                  isLoading={previewPeople.isLoading && previewPeople.options.length === 0}
                  onSearchChange={previewPeople.onSearchChange}
                  onListEnd={previewPeople.onListEnd}
                />
              </div>

              <div>
                <Button onClick={handleCalculatePolicy} disabled={isCalculating || !calcGuardId}>
                  {isCalculating ? (
                    <>
                      <Loader className="me-2 h-4 w-4 animate-spin" /> {text("resolving", "Resolving...")}
                    </>
                  ) : (
                    text("calculate", "Calculate Effective Policy")
                  )}
                </Button>
              </div>

              {calcResult && (
                <div className="space-y-4 rounded-xl border border-border bg-background p-4 dark:bg-white/[0.04] sm:p-5">
                  <div className="flex flex-col gap-2 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-accent" />
                      <h4 className="text-base font-semibold text-foreground">{text("effective_policy", "Effective policy")}</h4>
                    </div>
                    <Badge variant={calcResult.inherited ? "lightGray" : "lightPrimary"}>
                      {calcResult.inherited
                        ? text("inherited", "Inherited")
                        : isSsMode
                          ? text("ss_override_badge", "Site Supervisor override")
                          : text("guard_override_badge", "Employee override")}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-border bg-card p-4">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {text("late_check_in", "Late Check-In")}
                      </div>
                      <div className="mt-1 text-2xl font-bold text-foreground">
                        {calcResult.lateCheckInTime} <span className="text-sm font-medium text-muted-foreground">min</span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-border bg-card p-4">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {text("early_checkout", "Early Checkout")}
                      </div>
                      <div className="mt-1 text-2xl font-bold text-foreground">
                        {calcResult.earlyCheckOutTime} <span className="text-sm font-medium text-muted-foreground">min</span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-border bg-card p-4">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {text("source", "Source")}
                      </div>
                      <div className="mt-1 truncate text-lg font-semibold text-foreground">
                        {calcResult.sourceName || calcResult.sourceType}
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {calcResult.sourceType}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-lg border border-border bg-accent/10 p-3 text-sm text-foreground">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    <span>
                      {calcResult.sourceType === "GUARD"
                        ? text("explain_guard", "This employee has an individual override. It replaces group, site, and company rules.")
                        : calcResult.sourceType === "GROUP"
                        ? text("explain_group", "No individual override. The group rule from {{group}} follows this employee onto every site, including {{site}}.", {
                            group: calcResult.groupName || text("group", "group"),
                            site: calcResult.siteName || text("no_site", "no site"),
                          })
                        : calcResult.sourceType === "SITE"
                        ? text("explain_site", "No employee or group override. The rule comes from the site {{site}}.", {
                            site: calcResult.siteName || text("site", "site"),
                          })
                        : calcResult.sourceType === "DEFAULT"
                        ? text("explain_default", "No employee, group, site, or company grace row. 15 and 15 are only the system fallback.")
                        : text("explain_company", "No employee, group, or site override. The rule comes from the saved company default.")}
                      {" "}
                      {calcResult.siteSource === "SCHEDULE"
                        ? text("site_from_schedule", "Site used: {{site}} (the schedule this employee opens).", { site: calcResult.siteName || text("unknown_site", "Unknown site") })
                        : calcResult.siteSource === "PROFILE"
                        ? text("site_from_profile", "This employee has no schedule to open. Site used: {{site}} (profile site).", { site: calcResult.siteName || text("unknown_site", "Unknown site") })
                        : text("site_from_none", "This employee has no schedule to open and no profile site, so site rules were not applied.")}
                      {calcResult.groupName
                        ? ` ${text("group_used", "Group: {{group}}.", { group: calcResult.groupName })}`
                        : ` ${text("no_group", "This employee is not in a group.")}`}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* MODALS */}
      <AddEditGraceModal
        isOpen={graceModalState.isOpen}
        onClose={() => setGraceModalState((prev) => ({ ...prev, isOpen: false }))}
        onSuccess={refreshGrace}
        scopeType={graceModalState.scopeType}
        personKind={graceModalState.personKind || (isSsMode ? "siteSupervisor" : "guard")}
        assigneeUserType={assigneeUserType}
        targetItem={graceModalState.targetItem}
        t={t}
      />

      <ManageGroupModal
        isOpen={groupModalState.isOpen}
        onClose={() => setGroupModalState((prev) => ({ ...prev, isOpen: false }))}
        onSuccess={refreshGrace}
        group={groupModalState.group}
        assigneeUserType={assigneeUserType}
        t={t}
      />

      <ManageGroupMembersModal
        isOpen={membersModalState.isOpen}
        onClose={() => setMembersModalState((prev) => ({ ...prev, isOpen: false }))}
        onSuccess={refreshGrace}
        group={membersModalState.group}
        t={t}
      />
    </div>
  );
}

function ListPagination({
  page,
  pageSize,
  total,
  totalPages,
  lng,
  rowsLabel,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  lng: string;
  rowsLabel: string;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  if (total === 0) return null;

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-foreground">{rowsLabel}</span>
        <Select value={String(pageSize)} onValueChange={(value) => onPageSizeChange(Number(value))}>
          <SelectTrigger className="w-[100px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[10, 20, 30, 40, 50].map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <PaginationCard
        totalCount={total}
        currentPage={page}
        totalPages={totalPages}
        lng={lng}
        onPageChange={onPageChange}
      />
    </div>
  );
}

function FilterSearch({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative max-w-sm">
      <Search className="pointer-events-none absolute start-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="ps-9"
      />
    </div>
  );
}

function MetricTile({
  label,
  minutes,
  unit,
  hint,
}: {
  label: string;
  minutes: number;
  unit: string;
  hint: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background p-5 dark:bg-white/[0.04]">
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-3xl font-bold text-foreground">
          {minutes}{" "}
          <span className="text-sm font-medium text-muted-foreground">{unit}</span>
        </p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
        <Clock className="h-6 w-6" />
      </div>
    </div>
  );
}
