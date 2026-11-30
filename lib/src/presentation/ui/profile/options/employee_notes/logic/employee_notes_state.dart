import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/employee_note_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import '../../../../../../data/services/network/response/guard_response_data.dart';

base class EmployeeNotesState extends PaginationListState<EmployeeNoteData> {
  final List<GuardResponseData> guards;
  final List<SiteData> sites;
  final String searchQuery;
  final String? selectedGuardId;
  final String? selectedSiteId;
  final int currentTab; // 0 = Employee, 1 = Site, 2 = Company
  final bool isSubmitting; // true when add/edit/delete API call is in progress

  const EmployeeNotesState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.guards = const [],
    this.sites = const [],
    this.searchQuery = '',
    this.selectedGuardId,
    this.selectedSiteId,
    this.currentTab = 0,
    this.isSubmitting = false,
  });

  @override
  List<Object?> get props => [...super.props, guards, sites, searchQuery, selectedGuardId, selectedSiteId, currentTab, isSubmitting];

  @override
  EmployeeNotesState copyWith({
    bool? loading,
    List<EmployeeNoteData>? data,
    bool? reachAtEnd,
    Object? error,
    List<GuardResponseData>? guards,
    List<SiteData>? sites,
    String? searchQuery,
    String? selectedGuardId,
    String? selectedSiteId,
    int? currentTab,
    bool? isSubmitting,
    bool clearGuard = false,
    bool clearSite = false,
  }) {
    return EmployeeNotesState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      guards: guards ?? this.guards,
      sites: sites ?? this.sites,
      searchQuery: searchQuery ?? this.searchQuery,
      selectedGuardId: clearGuard ? null : (selectedGuardId ?? this.selectedGuardId),
      selectedSiteId: clearSite ? null : (selectedSiteId ?? this.selectedSiteId),
      currentTab: currentTab ?? this.currentTab,
      isSubmitting: isSubmitting ?? this.isSubmitting,
    );
  }
}
