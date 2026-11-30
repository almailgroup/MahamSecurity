import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/grace_config_model.dart';
import 'package:security_saas/src/utils/enum.dart';

enum GraceActionKind { created, updated, removed, groupCreated, groupUpdated, groupDeleted, membersUpdated }

class GraceFeedback extends Equatable {
  const GraceFeedback(this.kind, {this.count});

  final GraceActionKind kind;
  final int? count;

  @override
  List<Object?> get props => [kind, count];
}

class GraceListState<T> extends Equatable {
  const GraceListState({
    this.items = const [],
    this.page = 0,
    this.loading = false,
    this.loadingMore = false,
    this.reachEnd = false,
    this.search = '',
    this.error,
    this.loaded = false,
  });

  final List<T> items;
  final int page;
  final bool loading;
  final bool loadingMore;
  final bool reachEnd;
  final String search;
  final Object? error;
  final bool loaded;

  GraceListState<T> copyWith({
    List<T>? items,
    int? page,
    bool? loading,
    bool? loadingMore,
    bool? reachEnd,
    String? search,
    Object? error,
    bool clearError = false,
    bool? loaded,
  }) {
    return GraceListState<T>(
      items: items ?? this.items,
      page: page ?? this.page,
      loading: loading ?? this.loading,
      loadingMore: loadingMore ?? this.loadingMore,
      reachEnd: reachEnd ?? this.reachEnd,
      search: search ?? this.search,
      error: clearError ? null : (error ?? this.error),
      loaded: loaded ?? this.loaded,
    );
  }

  @override
  List<Object?> get props => [items, page, loading, loadingMore, reachEnd, search, error, loaded];
}

class AttendanceGraceSettingsState extends Equatable {
  const AttendanceGraceSettingsState({
    this.baselineStatus = const ProgressStatus.initial(),
    this.baseline,
    this.sites = const GraceListState(),
    this.groups = const GraceListState(),
    this.guards = const GraceListState(),
    this.previewGuards = const [],
    this.previewGuardsLoading = false,
    this.previewGuardsLoadingMore = false,
    this.previewGuardsReachEnd = false,
    this.previewGuardsLoaded = false,
    this.previewGuardPage = 0,
    this.previewSearch = '',
    this.selectedGuardId,
    this.selectedGuardName,
    this.preview,
    this.previewLoading = false,
    this.actionStatus = const ProgressStatus.initial(),
    this.actionToken = 0,
    this.assigneeUserType = 5,
  });

  final ProgressStatus<bool> baselineStatus;
  final CompanyGraceBaseline? baseline;
  final GraceListState<SiteGraceRow> sites;
  final GraceListState<GuardGroupItem> groups;
  final GraceListState<GuardGraceRow> guards;
  final List<GraceNamedOption> previewGuards;
  final bool previewGuardsLoading;
  final bool previewGuardsLoadingMore;
  final bool previewGuardsReachEnd;
  final bool previewGuardsLoaded;
  final int previewGuardPage;
  final String previewSearch;
  final String? selectedGuardId;
  final String? selectedGuardName;
  final ResolvedGracePreview? preview;
  final bool previewLoading;
  final ProgressStatus<GraceFeedback> actionStatus;
  final int actionToken;
  final int assigneeUserType;

  int get companyLate => baseline?.lateCheckInTime ?? 15;
  int get companyEarly => baseline?.earlyCheckOutTime ?? 15;

  bool get siteSupervisorTrack => assigneeUserType == UserType.siteSupervisor.value;

  bool get companyUsesFallback => baseline?.configId == null || baseline?.sourceType == 'DEFAULT';

  AttendanceGraceSettingsState copyWith({
    ProgressStatus<bool>? baselineStatus,
    CompanyGraceBaseline? baseline,
    GraceListState<SiteGraceRow>? sites,
    GraceListState<GuardGroupItem>? groups,
    GraceListState<GuardGraceRow>? guards,
    List<GraceNamedOption>? previewGuards,
    bool? previewGuardsLoading,
    bool? previewGuardsLoadingMore,
    bool? previewGuardsReachEnd,
    bool? previewGuardsLoaded,
    int? previewGuardPage,
    String? previewSearch,
    String? selectedGuardId,
    String? selectedGuardName,
    bool clearSelectedGuard = false,
    ResolvedGracePreview? preview,
    bool clearPreview = false,
    bool? previewLoading,
    ProgressStatus<GraceFeedback>? actionStatus,
    int? actionToken,
    int? assigneeUserType,
    bool clearBaseline = false,
  }) {
    return AttendanceGraceSettingsState(
      baselineStatus: baselineStatus ?? this.baselineStatus,
      baseline: clearBaseline ? null : (baseline ?? this.baseline),
      sites: sites ?? this.sites,
      groups: groups ?? this.groups,
      guards: guards ?? this.guards,
      previewGuards: previewGuards ?? this.previewGuards,
      previewGuardsLoading: previewGuardsLoading ?? this.previewGuardsLoading,
      previewGuardsLoadingMore: previewGuardsLoadingMore ?? this.previewGuardsLoadingMore,
      previewGuardsReachEnd: previewGuardsReachEnd ?? this.previewGuardsReachEnd,
      previewGuardsLoaded: previewGuardsLoaded ?? this.previewGuardsLoaded,
      previewGuardPage: previewGuardPage ?? this.previewGuardPage,
      previewSearch: previewSearch ?? this.previewSearch,
      selectedGuardId: clearSelectedGuard ? null : (selectedGuardId ?? this.selectedGuardId),
      selectedGuardName: clearSelectedGuard ? null : (selectedGuardName ?? this.selectedGuardName),
      preview: clearPreview ? null : (preview ?? this.preview),
      previewLoading: previewLoading ?? this.previewLoading,
      actionStatus: actionStatus ?? this.actionStatus,
      actionToken: actionToken ?? this.actionToken,
      assigneeUserType: assigneeUserType ?? this.assigneeUserType,
    );
  }

  @override
  List<Object?> get props => [
    baselineStatus,
    baseline,
    sites,
    groups,
    guards,
    previewGuards,
    previewGuardsLoading,
    previewGuardsLoadingMore,
    previewGuardsReachEnd,
    previewGuardsLoaded,
    previewGuardPage,
    previewSearch,
    selectedGuardId,
    selectedGuardName,
    preview,
    previewLoading,
    actionStatus,
    actionToken,
    assigneeUserType,
  ];
}
