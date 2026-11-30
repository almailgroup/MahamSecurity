import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/grace_config_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'attendance_grace_settings_state.dart';

base class AttendanceGraceSettingsCubit extends BaseCubit<AttendanceGraceSettingsState> {
  AttendanceGraceSettingsCubit({
    required SettingRepository settingRepository,
    required CompanyRepository companyRepository,
    required GuardRepository guardRepository,
    required SiteSupervisorRepository siteSupervisorRepository,
    required LoadingHandler loadingHandler,
  }) : _settingRepository = settingRepository,
       _companyRepository = companyRepository,
       _guardRepository = guardRepository,
       _siteSupervisorRepository = siteSupervisorRepository,
       _loadingHandler = loadingHandler,
       super(AttendanceGraceSettingsState(assigneeUserType: UserType.guard.value));

  final SettingRepository _settingRepository;
  final CompanyRepository _companyRepository;
  final GuardRepository _guardRepository;
  final SiteSupervisorRepository _siteSupervisorRepository;
  final LoadingHandler _loadingHandler;
  final int _pageSize = AppConstants.pageSize;

  int _baselineRequest = 0;
  int _siteRequest = 0;
  int _groupRequest = 0;
  int _guardRequest = 0;
  int _previewRequest = 0;

  void _toggleLoading(bool loading) {
    if (loading) {
      _loadingHandler.startLoading();
    } else {
      _loadingHandler.stopLoading();
    }
  }

  void _onActionError(Object error, StackTrace? stackTrace) {
    emit(
      state.copyWith(
        actionStatus: ProgressStatus.failed(error),
        actionToken: state.actionToken + 1,
        previewLoading: false,
      ),
    );
  }

  void _emitAction(GraceFeedback feedback) {
    emit(
      state.copyWith(actionStatus: ProgressStatus.success(feedback), actionToken: state.actionToken + 1),
    );
  }

  String? _query(String value) {
    final trimmed = value.trim();
    return trimmed.isEmpty ? null : trimmed;
  }

  List<T> _merge<T>(List<T> current, List<T> next, String Function(T item) idOf) {
    final seen = current.map(idOf).toSet();
    return [...current, ...next.where((item) => seen.add(idOf(item)))];
  }

  GraceNamedOption _guardOption(GuardResponseData guard) {
    final name = guard.name?.trim();
    final email = guard.email?.trim();
    final badge = guard.guard?.guardNumber?.trim();
    final subtitle = [
      if (badge != null && badge.isNotEmpty) '#$badge',
      if (email != null && email.isNotEmpty) email,
    ].join(' · ');
    return GraceNamedOption(
      id: guard.id ?? '',
      name: (name != null && name.isNotEmpty) ? name : (email ?? ''),
      subtitle: subtitle.isEmpty ? null : subtitle,
    );
  }

  void setWorkforce(int assigneeUserType, {required int tabIndex}) {
    if (state.assigneeUserType == assigneeUserType) return;
    _baselineRequest++;
    _siteRequest++;
    _groupRequest++;
    _guardRequest++;
    _previewRequest++;
    emit(
      state.copyWith(
        assigneeUserType: assigneeUserType,
        baselineStatus: const ProgressStatus.initial(),
        clearBaseline: true,
        sites: const GraceListState(),
        groups: const GraceListState(),
        guards: const GraceListState(),
        previewGuards: const [],
        previewGuardsLoading: false,
        previewGuardsLoadingMore: false,
        previewGuardsReachEnd: false,
        previewGuardsLoaded: false,
        previewGuardPage: 0,
        previewSearch: '',
        clearSelectedGuard: true,
        clearPreview: true,
        previewLoading: false,
      ),
    );
    loadBaseline();
    switch (tabIndex) {
      case 1:
        loadSites(reset: true);
      case 2:
        loadGroups(reset: true);
      case 3:
        loadGuards(reset: true);
    }
  }

  Future<void> loadBaseline({bool silent = false}) async {
    final requestId = ++_baselineRequest;
    final track = state.assigneeUserType;
    if (!silent) {
      emit(state.copyWith(baselineStatus: const ProgressStatus.processing()));
    }
    final result = await processRequest(
      () => _settingRepository.getCompanyGraceBaseline(assigneeUserType: track),
      errorHandler: (error, _) {
        if (requestId != _baselineRequest || silent) return;
        emit(state.copyWith(baselineStatus: ProgressStatus.failed(error)));
      },
    );
    if (result == null || requestId != _baselineRequest || state.assigneeUserType != track) return;
    emit(state.copyWith(baselineStatus: const ProgressStatus.success(true), baseline: result));
  }

  Future<void> _refreshLoaded() async {
    await loadBaseline(silent: true);
    if (state.sites.loaded) await loadSites(reset: true, keepItems: true);
    if (state.groups.loaded) await loadGroups(reset: true, keepItems: true);
    if (state.guards.loaded) await loadGuards(reset: true, keepItems: true);
  }

  void ensureSites() {
    if (state.sites.loaded || state.sites.loading) return;
    loadSites(reset: true);
  }

  void searchSites(String value) {
    emit(state.copyWith(sites: state.sites.copyWith(search: value)));
    loadSites(reset: true);
  }

  Future<void> refreshSites() => loadSites(reset: true, keepItems: true);

  void loadMoreSites() => loadSites(reset: false);

  Future<List<SiteGraceRow>> _fetchSites(int page, String search, int track) async {
    final sites = await _companyRepository.getSiteList(page: page, limit: _pageSize, search: _query(search));
    if (sites.isEmpty) return const [];
    final configs = await _settingRepository.getGraceConfigs(
      siteManagmentIds: sites.map((site) => site.id).join(','),
      limit: sites.length,
      assigneeUserType: track,
    );
    final bySite = <String, GraceConfigItem>{
      for (final config in configs)
        if (config.scopeType == GraceScope.site && config.siteManagmentId != null) config.siteManagmentId!: config,
    };
    return [
      for (final site in sites)
        SiteGraceRow(
          id: site.id,
          name: (site.name?.trim().isNotEmpty ?? false) ? site.name!.trim() : (site.email ?? site.id),
          email: site.email,
          grace: bySite[site.id],
        ),
    ];
  }

  Future<void> loadSites({bool reset = true, bool keepItems = false}) async {
    final current = state.sites;
    if (!reset && (current.loading || current.loadingMore || current.reachEnd)) return;
    final requestId = ++_siteRequest;
    final page = reset ? 1 : current.page + 1;
    final search = current.search;
    final track = state.assigneeUserType;
    emit(
      state.copyWith(
        sites: current.copyWith(
          loading: reset && !keepItems,
          loadingMore: !reset,
          reachEnd: reset ? false : current.reachEnd,
          items: reset && !keepItems ? const <SiteGraceRow>[] : current.items,
          clearError: true,
        ),
      ),
    );
    final rows = await processRequest(
      () => _fetchSites(page, search, track),
      errorHandler: (error, _) {
        if (requestId != _siteRequest) return;
        emit(state.copyWith(sites: state.sites.copyWith(loading: false, loadingMore: false, error: error, loaded: true)));
      },
    );
    if (rows == null || requestId != _siteRequest || state.assigneeUserType != track) return;
    emit(
      state.copyWith(
        sites: state.sites.copyWith(
          items: reset ? rows : _merge(state.sites.items, rows, (row) => row.id),
          page: page,
          loading: false,
          loadingMore: false,
          reachEnd: rows.length < _pageSize,
          loaded: true,
          clearError: true,
          search: search,
        ),
      ),
    );
  }

  void ensureGroups() {
    if (state.groups.loaded || state.groups.loading) return;
    loadGroups(reset: true);
  }

  void searchGroups(String value) {
    emit(state.copyWith(groups: state.groups.copyWith(search: value)));
    loadGroups(reset: true);
  }

  Future<void> refreshGroups() => loadGroups(reset: true, keepItems: true);

  void loadMoreGroups() => loadGroups(reset: false);

  Future<void> loadGroups({bool reset = true, bool keepItems = false}) async {
    final current = state.groups;
    if (!reset && (current.loading || current.loadingMore || current.reachEnd)) return;
    final requestId = ++_groupRequest;
    final page = reset ? 1 : current.page + 1;
    final search = current.search;
    final track = state.assigneeUserType;
    emit(
      state.copyWith(
        groups: current.copyWith(
          loading: reset && !keepItems,
          loadingMore: !reset,
          reachEnd: reset ? false : current.reachEnd,
          items: reset && !keepItems ? const <GuardGroupItem>[] : current.items,
          clearError: true,
        ),
      ),
    );
    final result = await processRequest(
      () => _settingRepository.getGuardGroups(
        page: page,
        limit: _pageSize,
        search: _query(search),
        assigneeUserType: track,
      ),
      errorHandler: (error, _) {
        if (requestId != _groupRequest) return;
        emit(
          state.copyWith(groups: state.groups.copyWith(loading: false, loadingMore: false, error: error, loaded: true)),
        );
      },
    );
    if (result == null || requestId != _groupRequest || state.assigneeUserType != track) return;
    final reachEnd = result.total > 0 ? page * _pageSize >= result.total : result.items.length < _pageSize;
    emit(
      state.copyWith(
        groups: state.groups.copyWith(
          items: reset ? result.items : _merge(state.groups.items, result.items, (item) => item.id),
          page: page,
          loading: false,
          loadingMore: false,
          reachEnd: reachEnd,
          loaded: true,
          clearError: true,
          search: search,
        ),
      ),
    );
  }

  void ensureGuards() {
    if (state.guards.loaded || state.guards.loading) return;
    loadGuards(reset: true);
  }

  void searchGuards(String value) {
    emit(state.copyWith(guards: state.guards.copyWith(search: value)));
    loadGuards(reset: true);
  }

  Future<void> refreshGuards() => loadGuards(reset: true, keepItems: true);

  void loadMoreGuards() => loadGuards(reset: false);

  Future<List<GuardGraceRow>> _fetchGuards(int page, String search, int track) async {
    if (track == UserType.siteSupervisor.value) {
      return _fetchSiteSupervisors(page, search, track);
    }
    final guards = await _guardRepository.getGuardList(page: page, limit: _pageSize, search: _query(search));
    final usable = guards.where((guard) => (guard.id ?? '').isNotEmpty).toList();
    if (usable.isEmpty) return const [];
    final configs = await _settingRepository.getGraceConfigs(
      guardIds: usable.map((guard) => guard.id).join(','),
      limit: usable.length,
      assigneeUserType: track,
    );
    final byGuard = <String, GraceConfigItem>{
      for (final config in configs)
        if (config.scopeType == GraceScope.guard && config.guardId != null) config.guardId!: config,
    };
    return [
      for (final guard in usable)
        GuardGraceRow(
          id: guard.id!,
          name: _guardOption(guard).name,
          email: guard.email,
          guardNumber: guard.guard?.guardNumber,
          grace: byGuard[guard.id],
        ),
    ];
  }

  Future<List<GuardGraceRow>> _fetchSiteSupervisors(int page, String search, int track) async {
    final people = await _siteSupervisorRepository.fetchList(
      page: page,
      limit: _pageSize,
      search: _query(search),
      isActive: 1,
      isPermission: true,
    );
    final usable = people.where((person) => person.id.isNotEmpty).toList();
    if (usable.isEmpty) return const [];
    final configs = await _settingRepository.getGraceConfigs(
      guardIds: usable.map((person) => person.id).join(','),
      limit: usable.length,
      assigneeUserType: track,
    );
    final byPerson = <String, GraceConfigItem>{
      for (final config in configs)
        if (config.scopeType == GraceScope.guard && config.guardId != null) config.guardId!: config,
    };
    return [
      for (final person in usable)
        GuardGraceRow(
          id: person.id,
          name: _supervisorOption(person).name,
          email: person.email,
          guardNumber: person.supervisorNumber,
          grace: byPerson[person.id],
        ),
    ];
  }

  GraceNamedOption _supervisorOption(SiteSupervisorListItem person) {
    final name = person.name?.trim();
    final email = person.email?.trim();
    final badge = person.supervisorNumber?.trim();
    final subtitle = [
      if (badge != null && badge.isNotEmpty) '#$badge',
      if (email != null && email.isNotEmpty) email,
    ].join(' · ');
    return GraceNamedOption(
      id: person.id,
      name: (name != null && name.isNotEmpty) ? name : (email ?? person.id),
      subtitle: subtitle.isEmpty ? null : subtitle,
    );
  }

  Future<GraceOptionPage> _peopleOptions({required String search, required int page}) async {
    if (state.assigneeUserType == UserType.siteSupervisor.value) {
      final people = await _siteSupervisorRepository.fetchList(
        page: page,
        limit: _pageSize,
        search: _query(search),
        isActive: 1,
        isPermission: true,
      );
      return GraceOptionPage(
        items: people.map(_supervisorOption).where((option) => option.id.isNotEmpty).toList(),
        hasMore: people.length >= _pageSize,
      );
    }
    final guards = await _guardRepository.getGuardList(page: page, limit: _pageSize, search: _query(search));
    return GraceOptionPage(
      items: guards.map(_guardOption).where((option) => option.id.isNotEmpty).toList(),
      hasMore: guards.length >= _pageSize,
    );
  }

  Future<void> loadGuards({bool reset = true, bool keepItems = false}) async {
    final current = state.guards;
    if (!reset && (current.loading || current.loadingMore || current.reachEnd)) return;
    final requestId = ++_guardRequest;
    final page = reset ? 1 : current.page + 1;
    final search = current.search;
    final track = state.assigneeUserType;
    emit(
      state.copyWith(
        guards: current.copyWith(
          loading: reset && !keepItems,
          loadingMore: !reset,
          reachEnd: reset ? false : current.reachEnd,
          items: reset && !keepItems ? const <GuardGraceRow>[] : current.items,
          clearError: true,
        ),
      ),
    );
    final rows = await processRequest(
      () => _fetchGuards(page, search, track),
      errorHandler: (error, _) {
        if (requestId != _guardRequest) return;
        emit(
          state.copyWith(guards: state.guards.copyWith(loading: false, loadingMore: false, error: error, loaded: true)),
        );
      },
    );
    if (rows == null || requestId != _guardRequest || state.assigneeUserType != track) return;
    emit(
      state.copyWith(
        guards: state.guards.copyWith(
          items: reset ? rows : _merge(state.guards.items, rows, (row) => row.id),
          page: page,
          loading: false,
          loadingMore: false,
          reachEnd: rows.length < _pageSize,
          loaded: true,
          clearError: true,
          search: search,
        ),
      ),
    );
  }

  void ensurePreviewGuards() {
    if (state.previewGuardsLoaded || state.previewGuardsLoading) return;
    loadPreviewGuards(reset: true);
  }

  void searchPreviewGuards(String value) {
    emit(state.copyWith(previewSearch: value));
    loadPreviewGuards(reset: true);
  }

  void loadMorePreviewGuards() => loadPreviewGuards(reset: false);

  Future<void> loadPreviewGuards({bool reset = true}) async {
    if (!reset && (state.previewGuardsLoading || state.previewGuardsLoadingMore || state.previewGuardsReachEnd)) {
      return;
    }
    final requestId = ++_previewRequest;
    final page = reset ? 1 : state.previewGuardPage + 1;
    final search = state.previewSearch;
    final track = state.assigneeUserType;
    emit(
      state.copyWith(
        previewGuardsLoading: reset,
        previewGuardsLoadingMore: !reset,
        previewGuardsReachEnd: reset ? false : state.previewGuardsReachEnd,
        previewGuards: reset ? const [] : state.previewGuards,
      ),
    );
    final options = await processRequest(
      () => _peopleOptions(search: search, page: page),
      errorHandler: (error, _) {
        if (requestId != _previewRequest) return;
        emit(state.copyWith(previewGuardsLoading: false, previewGuardsLoadingMore: false, previewGuardsLoaded: true));
        _onActionError(error, null);
      },
    );
    if (options == null || requestId != _previewRequest || state.assigneeUserType != track) return;
    emit(
      state.copyWith(
        previewGuards: reset ? options.items : _merge(state.previewGuards, options.items, (item) => item.id),
        previewGuardPage: page,
        previewGuardsLoading: false,
        previewGuardsLoadingMore: false,
        previewGuardsReachEnd: !options.hasMore,
        previewGuardsLoaded: true,
        previewSearch: search,
      ),
    );
  }

  void selectPreviewGuard(GraceNamedOption option) {
    emit(state.copyWith(selectedGuardId: option.id, selectedGuardName: option.name, clearPreview: true));
  }

  Future<void> calculatePreview() async {
    final guardId = state.selectedGuardId;
    if (guardId == null || guardId.isEmpty) return;
    emit(state.copyWith(previewLoading: true, clearPreview: true));
    final result = await processRequest(
      () => _settingRepository.previewGraceConfig(guardId),
      errorHandler: _onActionError,
    );
    if (result == null) {
      if (state.previewLoading) emit(state.copyWith(previewLoading: false));
      return;
    }
    emit(state.copyWith(previewLoading: false, preview: result));
  }

  Future<GraceOptionPage> searchPickList({required String scopeType, required String search, required int page}) async {
    if (scopeType == GraceScope.site) {
      final sites = await _companyRepository.getSiteList(page: page, limit: _pageSize, search: _query(search));
      return GraceOptionPage(
        items: [
          for (final site in sites)
            GraceNamedOption(
              id: site.id,
              name: (site.name?.trim().isNotEmpty ?? false) ? site.name!.trim() : (site.email ?? site.id),
              subtitle: site.email,
            ),
        ],
        hasMore: sites.length >= _pageSize,
      );
    }
    if (scopeType == GraceScope.group) {
      final groups = await _settingRepository.getGuardGroups(
        page: page,
        limit: _pageSize,
        search: _query(search),
        assigneeUserType: state.assigneeUserType,
      );
      final hasMore = groups.total > 0 ? page * _pageSize < groups.total : groups.items.length >= _pageSize;
      return GraceOptionPage(
        items: [
          for (final group in groups.items) GraceNamedOption(id: group.id, name: group.name, subtitle: group.description),
        ],
        hasMore: hasMore,
      );
    }
    return _peopleOptions(search: search, page: page);
  }

  Future<bool> saveGrace({
    required String scopeType,
    String? targetId,
    String? configId,
    required int lateCheckInTime,
    required int earlyCheckOutTime,
  }) async {
    final track = state.assigneeUserType;
    final result = await processRequest(() async {
      if (configId != null && configId.isNotEmpty) {
        await _settingRepository.updateGraceConfig(
          id: configId,
          lateCheckInTime: lateCheckInTime,
          earlyCheckOutTime: earlyCheckOutTime,
        );
        return GraceActionKind.updated;
      }
      await _settingRepository.createGraceConfig(
        scopeType: scopeType,
        lateCheckInTime: lateCheckInTime,
        earlyCheckOutTime: earlyCheckOutTime,
        assigneeUserType: track,
        siteManagmentId: scopeType == GraceScope.site ? targetId : null,
        guardGroupId: scopeType == GraceScope.group ? targetId : null,
        guardId: scopeType == GraceScope.guard ? targetId : null,
      );
      return GraceActionKind.created;
    }, loadingHandler: _toggleLoading, errorHandler: _onActionError);
    if (result == null) return false;
    await _refreshLoaded();
    _emitAction(GraceFeedback(result));
    return true;
  }

  Future<bool> deleteGrace(String id) async {
    final result = await processRequest(() async {
      await _settingRepository.deleteGraceConfig(id);
      return true;
    }, loadingHandler: _toggleLoading, errorHandler: _onActionError);
    if (result != true) return false;
    await _refreshLoaded();
    _emitAction(const GraceFeedback(GraceActionKind.removed));
    return true;
  }

  Future<bool> saveGroup({String? id, required String name, String? description}) async {
    final creating = id == null || id.isEmpty;
    final track = state.assigneeUserType;
    final result = await processRequest(() async {
      if (creating) {
        await _settingRepository.createGuardGroup(name: name, description: description, assigneeUserType: track);
      } else {
        await _settingRepository.updateGuardGroup(id: id, name: name, description: description);
      }
      return true;
    }, loadingHandler: _toggleLoading, errorHandler: _onActionError);
    if (result != true) return false;
    await _refreshLoaded();
    _emitAction(GraceFeedback(creating ? GraceActionKind.groupCreated : GraceActionKind.groupUpdated));
    return true;
  }

  Future<bool> deleteGroup(String id) async {
    final result = await processRequest(() async {
      await _settingRepository.deleteGuardGroup(id);
      return true;
    }, loadingHandler: _toggleLoading, errorHandler: _onActionError);
    if (result != true) return false;
    await _refreshLoaded();
    _emitAction(const GraceFeedback(GraceActionKind.groupDeleted));
    return true;
  }

  Future<GroupMembersDraft?> loadGroupMembers(String groupId) async {
    return processRequest(() async {
      final results = await Future.wait([
        _settingRepository.getGuardGroup(groupId),
        _settingRepository.getGroupAssignments(),
      ]);
      final detail = results[0] as GuardGroupDetail;
      final assignments = results[1] as List<GroupAssignment>;
      return GroupMembersDraft(
        selectedIds: detail.members.map((member) => member.id).where((id) => id.isNotEmpty).toList(),
        pinned: [
          for (final member in detail.members)
            if (member.name.trim().isNotEmpty) member.toOption(),
        ],
        assignments: {for (final item in assignments) item.guardId: item},
      );
    }, errorHandler: _onActionError);
  }

  Future<bool> saveGroupMembers({required String groupId, required List<String> guardIds}) async {
    final result = await processRequest(() async {
      await _settingRepository.updateGuardGroupMembers(id: groupId, guardIds: guardIds);
      return guardIds.length;
    }, loadingHandler: _toggleLoading, errorHandler: _onActionError);
    if (result == null) return false;
    await _refreshLoaded();
    _emitAction(GraceFeedback(GraceActionKind.membersUpdated, count: result));
    return true;
  }
}
