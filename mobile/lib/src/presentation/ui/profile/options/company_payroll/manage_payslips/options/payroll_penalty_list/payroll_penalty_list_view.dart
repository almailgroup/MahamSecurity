import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_state.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/attendance_approval_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/logic/attendance_approval_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/logic/attendance_approval_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/logic/manual_entry_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/logic/manual_entry_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/manual_entry_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/task_penalty_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/task_penalty_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_tab_counts.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/task_penalty_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class PayrollPenaltyListArgs {
  const PayrollPenaltyListArgs({required this.month, required this.year, this.assigneeUserType});

  final int month;
  final int year;
  final int? assigneeUserType;
}

class PayrollPenaltyListScreen extends StatelessWidget {
  const PayrollPenaltyListScreen({super.key, required this.args});

  final PayrollPenaltyListArgs args;

  @override
  Widget build(BuildContext context) {
    return _PayrollPenaltyListView(month: args.month, year: args.year, assigneeUserType: args.assigneeUserType);
  }
}

class _PayrollPenaltyListView extends StatefulWidget {
  const _PayrollPenaltyListView({required this.month, required this.year, this.assigneeUserType});

  final int month;
  final int year;
  final int? assigneeUserType;

  @override
  State<_PayrollPenaltyListView> createState() => _PayrollPenaltyListViewState();
}

class _PayrollPenaltyListViewState extends State<_PayrollPenaltyListView> with TickerProviderStateMixin {
  late final TabController _workforceController;
  late final bool _showWorkforceTabs;
  int _workforceIndex = 0;
  int _moduleTabIndex = 0;
  late final PenaltyListBloc _penalties;
  late final PenaltyListBloc _selfie;
  late final TaskPenaltyListBloc _tasks;
  late final AttendanceApprovalListBloc _attendance;
  late final ManualEntryListBloc _manual;
  late final String _fromDate;
  late final String _toDate;
  int _pendingCountRequest = 0;
  PenaltyWorkforceCounts _tabCounts = PenaltyWorkforceCounts.empty;

  /// Selfie day-final actions apply to employees only.
  bool get _showSelfieTab => !(_showWorkforceTabs && _workforceIndex == 1);

  PenaltyTabCounts get _activeCounts => _showWorkforceTabs
      ? (_workforceIndex == 1 ? _tabCounts.siteSupervisor : _tabCounts.employee)
      : _tabCounts.current;

  @override
  void initState() {
    super.initState();
    final loggedInType = UserType.fromValue(RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType);
    _showWorkforceTabs =
        loggedInType == UserType.company ||
        loggedInType == UserType.companyRole ||
        loggedInType == UserType.siteManagement;
    final initialWorkforceIndex = widget.assigneeUserType == UserType.siteSupervisor.value ? 1 : 0;
    _workforceIndex = initialWorkforceIndex;
    _workforceController = TabController(length: 2, vsync: this, initialIndex: initialWorkforceIndex);

    _fromDate = _isoDate(DateTime(widget.year, widget.month, 1));
    _toDate = _isoDate(DateTime(widget.year, widget.month + 1, 0));
    final fromDate = _fromDate;
    final toDate = _toDate;
    WidgetsBinding.instance.addPostFrameCallback((_) => _refreshPendingCounts());
    final assigneeUserType = _showWorkforceTabs ? (widget.assigneeUserType ?? UserType.guard.value) : null;
    final penaltyRepository = RepositoryProvider.of<PenaltyRepository>(context);
    final attendanceRepository = RepositoryProvider.of<AttendanceApprovalRepository>(context);
    final amazonRepository = RepositoryProvider.of<AmazonRepository>(context);

    _penalties = _lockedPenaltyBloc(
      repository: penaltyRepository,
      amazonRepository: amazonRepository,
      fromDate: fromDate,
      toDate: toDate,
      assigneeUserType: assigneeUserType,
      statuses: PenaltyStatusHelper.payrollReviewStatuses,
    );
    _selfie = _lockedPenaltyBloc(
      repository: penaltyRepository,
      amazonRepository: amazonRepository,
      fromDate: fromDate,
      toDate: toDate,
      assigneeUserType: assigneeUserType,
      source: 'selfie',
    );
    _tasks =
        TaskPenaltyListBloc(
            const TaskPenaltyListState(),
            repository: penaltyRepository,
            loadingHandler: LoadingDialogHandler(context: context),
          )
          ..filtersLocked = true
          ..decisionFilter = 1
          ..startDateFilter = fromDate
          ..endDateFilter = toDate;
    _attendance =
        AttendanceApprovalListBloc(
            const AttendanceApprovalListState(),
            repository: attendanceRepository,
            loadingHandler: LoadingDialogHandler(context: context),
            pageSize: 500,
          )
          ..filtersLocked = true
          ..payrollReview = true
          ..fromDateFilter = fromDate
          ..toDateFilter = toDate
          ..assigneeUserType = assigneeUserType;
    _manual =
        ManualEntryListBloc(
            const ManualEntryListState(),
            repository: attendanceRepository,
            loadingHandler: LoadingDialogHandler(context: context),
            pageSize: 500,
          )
          ..filtersLocked = true
          ..payrollReview = true
          ..fromDateFilter = fromDate
          ..toDateFilter = toDate
          ..assigneeUserType = assigneeUserType;
  }

  PenaltyListBloc _lockedPenaltyBloc({
    required PenaltyRepository repository,
    required AmazonRepository amazonRepository,
    required String fromDate,
    required String toDate,
    required int? assigneeUserType,
    String? source,
    String? statuses,
  }) {
    final bloc =
        PenaltyListBloc(
            const PenaltyListState(),
            repository: repository,
            amazonRepository: amazonRepository,
            loadingHandler: LoadingDialogHandler(context: context),
          )
          ..filtersLocked = true
          ..fromDateFilter = fromDate
          ..toDateFilter = toDate
          ..source = source
          ..assigneeUserType = assigneeUserType;
    if (statuses != null && statuses.isNotEmpty) {
      bloc.statusesFilter = statuses;
    } else {
      bloc.statusFilter = PenaltyStatusHelper.approved;
    }
    return bloc;
  }

  Future<void> _refreshPendingCounts() async {
    if (!mounted) return;
    final profile = context.read<UserProfileBloc>().state;
    final userType = UserType.values.firstWhereOrNull((element) => element.value == profile.data?.userType) ??
        UserType.fromValue(RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType);
    final permissions = profile.rolePermissionList;
    final showCompanyReview = userType == UserType.company || userType == UserType.companyRole;
    final canViewAttendance = userType == UserType.company ||
        userType == UserType.siteManagement ||
        (userType == UserType.companyRole && permissions.contains(RolePermissionEnum.attendanceList.key));
    final requestId = ++_pendingCountRequest;
    final counts = await PenaltyTabCountLoader(
      penaltyRepository: RepositoryProvider.of<PenaltyRepository>(context),
      attendanceRepository: RepositoryProvider.of<AttendanceApprovalRepository>(context),
      guardRepository: RepositoryProvider.of<GuardRepository>(context),
    ).load(
      fetchBothWorkforceCounts: _showWorkforceTabs,
      showCompanyReviewPendingCounts: showCompanyReview,
      canViewAttendance: canViewAttendance,
      revocableOnly: true,
      includeSelfieForCurrent: _showSelfieTab,
      workforceAssigneeUserType: _showWorkforceTabs
          ? (_workforceIndex == 1 ? UserType.siteSupervisor.value : UserType.guard.value)
          : widget.assigneeUserType,
      fromDate: _fromDate,
      toDate: _toDate,
    );
    if (!mounted || requestId != _pendingCountRequest) return;
    setState(() => _tabCounts = counts);
  }

  void _onWorkforceChanged(int index) {
    final assigneeUserType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
    _penalties.applyAssigneeUserType(assigneeUserType);
    _selfie.applyAssigneeUserType(assigneeUserType);
    _attendance.applyAssigneeUserType(assigneeUserType);
    _manual.applyAssigneeUserType(assigneeUserType);
    if (_workforceIndex == index) return;
    final previousIndex = _moduleTabIndex;
    final wasShowingSelfie = _showSelfieTab;
    setState(() {
      _workforceIndex = index;
      _moduleTabIndex = _remapModuleIndex(
        previousIndex: previousIndex,
        wasShowingSelfie: wasShowingSelfie,
        showSelfie: _showSelfieTab,
      );
    });
  }

  int _remapModuleIndex({required int previousIndex, required bool wasShowingSelfie, required bool showSelfie}) {
    if (wasShowingSelfie == showSelfie) return previousIndex;
    final next = wasShowingSelfie && !showSelfie
        ? (previousIndex <= 1 ? 0 : previousIndex - 1)
        : (previousIndex == 0 ? 0 : previousIndex + 1);
    final length = showSelfie ? 5 : 4;
    return next.clamp(0, length - 1);
  }

  String _isoDate(DateTime date) {
    final month = date.month.toString().padLeft(2, '0');
    final day = date.day.toString().padLeft(2, '0');
    return '${date.year}-$month-$day';
  }

  @override
  void dispose() {
    _workforceController.dispose();
    _penalties.close();
    _selfie.close();
    _tasks.close();
    _attendance.close();
    _manual.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final monthLabel = MaterialLocalizations.of(context).formatMonthYear(DateTime(widget.year, widget.month));

    return MultiBlocProvider(
      providers: [
        BlocProvider.value(value: _penalties),
        BlocProvider.value(value: _tasks),
        BlocProvider.value(value: _attendance),
        BlocProvider.value(value: _manual),
      ],
      child: Scaffold(
        appBar: CustomAppBar(title: l10n.penaltyList),
        body: SafeArea(
          top: false,
          child: MultiBlocListener(
            listeners: [
              BlocListener<PenaltyListBloc, PenaltyListState>(
                listenWhen: (previous, current) => !current.loading && previous.data != current.data,
                listener: (context, state) => _refreshPendingCounts(),
              ),
              BlocListener<AttendanceApprovalListBloc, AttendanceApprovalListState>(
                listenWhen: (previous, current) => !current.loading && previous.data != current.data,
                listener: (context, state) => _refreshPendingCounts(),
              ),
              BlocListener<ManualEntryListBloc, ManualEntryListState>(
                listenWhen: (previous, current) => !current.loading && previous.data != current.data,
                listener: (context, state) => _refreshPendingCounts(),
              ),
              BlocListener<UserProfileBloc, UserProfileState>(
                listenWhen: (previous, current) =>
                    previous.data?.userType != current.data?.userType ||
                    previous.rolePermissionList != current.rolePermissionList,
                listener: (context, state) => _refreshPendingCounts(),
              ),
            ],
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.normal, Spacing.large, Spacing.small),
                  child: Text(
                    '${l10n.payrollPenaltyListHint} $monthLabel',
                    style: context.textTheme.bodySmall?.copyWith(
                      color: context.colorScheme.onSurface.applyOpacity(0.7),
                    ),
                  ),
                ),
                if (_showWorkforceTabs)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(Spacing.large, 0, Spacing.large, Spacing.small),
                    child: FillTabBar(
                      controller: _workforceController,
                      onTap: _onWorkforceChanged,
                      tabs: [
                        Tab(
                          child: TabBadgeText(text: l10n.employees, count: _tabCounts.employee.total),
                        ),
                        Tab(
                          child: TabBadgeText(text: l10n.siteSupervisors, count: _tabCounts.siteSupervisor.total),
                        ),
                      ],
                    ),
                  ),
                Expanded(
                  child: _PayrollPenaltyModuleTabs(
                    key: ValueKey(_showSelfieTab),
                    showSelfie: _showSelfieTab,
                    counts: _activeCounts,
                    initialIndex: _moduleTabIndex,
                    onIndexChanged: (index) => _moduleTabIndex = index,
                    selfieBloc: _selfie,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _PayrollPenaltyModuleTabs extends StatefulWidget {
  const _PayrollPenaltyModuleTabs({
    super.key,
    required this.showSelfie,
    required this.counts,
    required this.initialIndex,
    required this.onIndexChanged,
    required this.selfieBloc,
  });

  final bool showSelfie;
  final PenaltyTabCounts counts;
  final int initialIndex;
  final ValueChanged<int> onIndexChanged;
  final PenaltyListBloc selfieBloc;

  @override
  State<_PayrollPenaltyModuleTabs> createState() => _PayrollPenaltyModuleTabsState();
}

class _PayrollPenaltyModuleTabsState extends State<_PayrollPenaltyModuleTabs> with TickerProviderStateMixin {
  late final TabController _controller;
  int _reportedIndex = 0;

  @override
  void initState() {
    super.initState();
    final length = widget.showSelfie ? 5 : 4;
    final initialIndex = widget.initialIndex.clamp(0, length - 1);
    _reportedIndex = initialIndex;
    _controller = TabController(length: length, vsync: this, initialIndex: initialIndex);
    _controller.addListener(_handleTabChange);
  }

  void _handleTabChange() {
    if (!mounted) return;
    final index = _controller.index;
    if (index == _reportedIndex) return;
    _reportedIndex = index;
    widget.onIndexChanged(index);
  }

  @override
  void dispose() {
    _controller.removeListener(_handleTabChange);
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(Spacing.large, 0, Spacing.large, Spacing.small),
          child: FillTabBar(
            controller: _controller,
            isScrollable: true,
            tabs: [
              Tab(
                child: TabBadgeText(text: l10n.penalties, count: widget.counts.penalties),
              ),
              if (widget.showSelfie) Tab(child: TabBadgeText(text: l10n.selfiePenalties, count: widget.counts.selfie)),
              Tab(text: l10n.taskPenalties),
              Tab(child: TabBadgeText(text: l10n.payrollAttendanceApprovals, count: widget.counts.attendance)),
              Tab(child: TabBadgeText(text: l10n.payrollManualAttendanceEntry, count: widget.counts.manual)),
            ],
          ),
        ),
        Expanded(
          child: TabBarView(
            controller: _controller,
            children: [
              const _KeepAliveTab(child: PenaltyListScreen(embedded: true)),
              if (widget.showSelfie)
                _KeepAliveTab(
                  child: BlocProvider.value(value: widget.selfieBloc, child: const PenaltyListScreen(embedded: true)),
                ),
              const _KeepAliveTab(child: TaskPenaltyListScreen(embedded: true)),
              const _KeepAliveTab(child: AttendanceApprovalListScreen(embedded: true)),
              const _KeepAliveTab(child: ManualEntryListScreen(embedded: true)),
            ],
          ),
        ),
      ],
    );
  }
}

class _KeepAliveTab extends StatefulWidget {
  const _KeepAliveTab({required this.child});

  final Widget child;

  @override
  State<_KeepAliveTab> createState() => _KeepAliveTabState();
}

class _KeepAliveTabState extends State<_KeepAliveTab> with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return widget.child;
  }
}
