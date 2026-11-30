import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/employee_availability/logic/employee_availability_bloc.dart';
import 'package:security_saas/src/presentation/ui/employee_availability/logic/employee_availability_event.dart';
import 'package:security_saas/src/presentation/ui/employee_availability/logic/employee_availability_state.dart';
import 'package:security_saas/src/presentation/ui/employee_availability/sites_without_guard_list.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../logic/user_profile.dart';

class EmployeeAvailabilityView extends StatelessWidget {
  const EmployeeAvailabilityView({super.key});

  @override
  Widget build(BuildContext context) {
    final workforce = GoRouterState.of(context).uri.queryParameters['workforce'];
    final initialTab = switch (workforce) {
      'sitesWithoutSupervisor' => 3,
      'sitesWithoutGuard' => 2,
      'siteSupervisor' => 1,
      _ => 0,
    };
    final initialAssigneeType = initialTab == 1 ? UserType.siteSupervisor.value : UserType.guard.value;

    return BlocProvider(
      create: (context) {
        final bloc = EmployeeAvailabilityBloc(companyRepository: RepositoryProvider.of(context));
        final isSitesTab = workforce == 'sitesWithoutGuard' || workforce == 'sitesWithoutSupervisor';
        final needsFetch =
            !isSitesTab &&
            (bloc.state.data.isEmpty || bloc.state.assigneeUserType != initialAssigneeType);
        if (needsFetch) {
          bloc.add(ChangeEmployeeAvailabilityWorkforce(initialAssigneeType));
        }
        return bloc;
      },
      child: _EmployeeAvailabilityScreen(initialTab: initialTab),
    );
  }
}

class _EmployeeAvailabilityScreen extends StatefulWidget {
  const _EmployeeAvailabilityScreen({required this.initialTab});

  final int initialTab;

  @override
  State<_EmployeeAvailabilityScreen> createState() => _EmployeeAvailabilityScreenState();
}

class _EmployeeAvailabilityScreenState extends State<_EmployeeAvailabilityScreen> {
  final TextEditingController _searchController = TextEditingController();
  String _selectedDaysLeft = '';
  bool _isFilterDialogOpen = false;
  late int _workforceTab;

  @override
  void initState() {
    super.initState();
    _workforceTab = widget.initialTab;
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bloc = context.read<EmployeeAvailabilityBloc>();
    final l10n = context.localizations;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.employeeAvailabilityList.key);
    final showWorkforceTabs =
        userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteManagement;
    final showingSitesWithoutGuard = showWorkforceTabs && _workforceTab == 2;
    final showingSitesWithoutSupervisor = showWorkforceTabs && _workforceTab == 3;
    final showingSiteSupervisors = showWorkforceTabs && _workforceTab == 1;

    final page = Scaffold(
      appBar: CustomAppBar(title: l10n.employeeAvailability),
      body: !canView
          ? const AccessDeniedView()
          : SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(Spacing.large),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (showWorkforceTabs) ...[
                      FillTabBar(
                        isScrollable: true,
                        onTap: (index) => _onWorkforceTabChanged(index, bloc),
                        tabs: [
                          Tab(text: l10n.employees),
                          Tab(text: l10n.siteSupervisors),
                          Tab(text: l10n.sitesWithoutGuard),
                          Tab(text: l10n.sitesWithoutSupervisor),
                        ],
                      ),
                      const Gap(Spacing.medium),
                    ],
                    if (showingSitesWithoutGuard)
                      const Expanded(child: SitesWithoutGuardList(key: ValueKey('sites-without-employee')))
                    else if (showingSitesWithoutSupervisor)
                      const Expanded(
                        child: SitesWithoutGuardList(
                          key: ValueKey('sites-without-supervisor'),
                          kind: SitesWithoutAssignmentKind.supervisor,
                        ),
                      )
                    else ...[
                      SearchTextField(
                        controller: _searchController,
                        hasActiveFilter: _selectedDaysLeft.isNotEmpty,
                        onChanged: (val) => bloc.add(SearchEmployeeAvailability(val)),
                        onTapFilter: () async {
                          if (_isFilterDialogOpen) return;
                          _isFilterDialogOpen = true;

                          final result = await _openFilterSheet(
                            selectedDaysLeft: _selectedDaysLeft,
                            onClearFilter: _selectedDaysLeft.isNotEmpty
                                ? () {
                                    setState(() {
                                      _selectedDaysLeft = '';
                                    });
                                    bloc.add(const FilterEmployeeAvailability(''));
                                  }
                                : null,
                          );

                          _isFilterDialogOpen = false;

                          if (result != null) {
                            setState(() {
                              _selectedDaysLeft = result;
                            });
                            bloc.add(FilterEmployeeAvailability(result));
                          }
                        },
                      ),
                      const Gap(Spacing.medium),

                      Expanded(
                        child: RefreshIndicator(
                          onRefresh: () async {
                            bloc.add(const FetchEmployeeAvailability());
                          },
                          child: BlocBuilder<EmployeeAvailabilityBloc, EmployeeAvailabilityState>(
                            builder: (context, state) {
                              if (state.status is ProgressStatusProcessing && state.page == 1) {
                                return ListView.separated(
                                  physics: const NeverScrollableScrollPhysics(),
                                  itemCount: 6,
                                  separatorBuilder: (context, index) => const Gap(Spacing.medium),
                                  itemBuilder: (context, index) => const EmployeeAvailabilityShimmer(),
                                );
                              }
                              if (state.data.isEmpty) {
                                return ListView(
                                  physics: const AlwaysScrollableScrollPhysics(),
                                  children: [
                                    SizedBox(
                                      height: MediaQuery.of(context).size.height * 0.5,
                                      child: Center(
                                        child: EmptyDataView(
                                          icon: LottieBuilder.asset(
                                            LottieFiles.emptyView,
                                            height: 200,
                                            fit: BoxFit.cover,
                                          ),
                                          title: showingSiteSupervisors
                                              ? l10n.noSiteSupervisorsMatchAvailability
                                              : l10n.noEmployeesMatchTheAvailabilityCriteria,
                                        ),
                                      ),
                                    ),
                                  ],
                                );
                              }
                              final showLoader =
                                  !state.reachAtEnd &&
                                  state.data.isNotEmpty &&
                                  state.status is ProgressStatusProcessing;
                              return LoadMoreListener(
                                onScrollToEnd: () => bloc.add(const FetchEmployeeAvailability(isLoadMore: true)),
                                child: ListView.separated(
                                  physics: const AlwaysScrollableScrollPhysics(),
                                  itemCount: state.data.length + (showLoader ? 1 : 0),
                                  separatorBuilder: (context, index) => const Gap(Spacing.medium),
                                  itemBuilder: (context, index) {
                                    if (index == state.data.length) {
                                      return const Padding(
                                        padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                                        child: Center(child: LoadingIndicator(size: 30)),
                                      );
                                    }
                                    final item = state.data[index];
                                    final isFree = item.status?.toLowerCase() == 'free';
                                    return CommonCard(
                                      padding: const EdgeInsets.all(Spacing.medium),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Row(
                                            children: [
                                              Container(
                                                height: 48,
                                                width: 48,
                                                decoration: BoxDecoration(
                                                  shape: BoxShape.circle,
                                                  border: Border.all(
                                                    color: context.colorScheme.onPrimaryContainer,
                                                    width: 0.3,
                                                  ),
                                                ),
                                                child: Center(
                                                  child: Text(
                                                    item.guardName?.isNotEmpty == true
                                                        ? item.guardName![0].toUpperCase()
                                                        : 'G',
                                                    style: TextStyle(
                                                      color: Theme.of(context).colorScheme.onPrimaryContainer,
                                                      fontWeight: FontWeight.bold,
                                                      fontSize: 20,
                                                    ),
                                                  ),
                                                ),
                                              ),
                                              const Gap(Spacing.medium),
                                              Expanded(
                                                child: Column(
                                                  crossAxisAlignment: CrossAxisAlignment.start,
                                                  children: [
                                                    Text(
                                                      item.guardName ?? '-',
                                                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                                        fontWeight: FontWeight.bold,
                                                        letterSpacing: 0.2,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                              Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                                decoration: BoxDecoration(
                                                  color: isFree
                                                      ? AppColors.green.withAlpha(20)
                                                      : AppColors.orange.withAlpha(20),
                                                  borderRadius: BorderRadius.circular(24),
                                                  border: Border.all(
                                                    color: isFree
                                                        ? AppColors.green.withAlpha(100)
                                                        : AppColors.orange.withAlpha(100),
                                                  ),
                                                ),
                                                child: Row(
                                                  mainAxisSize: MainAxisSize.min,
                                                  children: [
                                                    Icon(
                                                      isFree ? Icons.check_circle_outline : Icons.access_time,
                                                      size: 14,
                                                      color: isFree ? AppColors.green : AppColors.orange,
                                                    ),
                                                    const Gap(6),
                                                    Text(
                                                      isFree
                                                          ? l10n.freeEmployee
                                                          : (item.daysLeft == 1
                                                                ? l10n.day1
                                                                : item.daysLeft == 2
                                                                ? l10n.day2
                                                                : item.daysLeft == 3
                                                                ? l10n.day3
                                                                : item.daysLeft == 4
                                                                ? l10n.day4
                                                                : item.daysLeft == 5
                                                                ? l10n.day5
                                                                : item.daysLeft == 6
                                                                ? l10n.day6
                                                                : item.daysLeft == 7
                                                                ? l10n.day7
                                                                : (item.daysLeft == null || item.daysLeft == 0)
                                                                ? l10n.endsToday
                                                                : '${item.daysLeft} ${l10n.days}'),
                                                      style: TextStyle(
                                                        color: isFree ? AppColors.green : AppColors.orange,
                                                        fontSize: 12,
                                                        fontWeight: FontWeight.bold,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                              if (item.gapFreeDays != null && item.gapFreeDays! > 0) ...[
                                                const Gap(Spacing.small),
                                                Tooltip(
                                                  triggerMode: TooltipTriggerMode.tap,
                                                  showDuration: const Duration(seconds: 2),
                                                  preferBelow: false,
                                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                                  margin: const EdgeInsets.symmetric(horizontal: Spacing.medium),
                                                  decoration: BoxDecoration(
                                                    color: Theme.of(context).colorScheme.inverseSurface,
                                                    borderRadius: BorderRadius.circular(8),
                                                    boxShadow: [
                                                      BoxShadow(
                                                        color: Colors.black.withAlpha(20),
                                                        blurRadius: 8,
                                                        offset: const Offset(0, 4),
                                                      ),
                                                    ],
                                                  ),
                                                  textStyle: TextStyle(
                                                    color: Theme.of(context).colorScheme.onInverseSurface,
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w600,
                                                  ),
                                                  message: item.gapFreeDays == 1
                                                      ? l10n.freeDayBeforeNextScheduling(1)
                                                      : l10n.freeDaysBeforeNextScheduling(item.gapFreeDays!),
                                                  child: Container(
                                                    padding: const EdgeInsets.all(6),
                                                    decoration: BoxDecoration(
                                                      shape: BoxShape.circle,
                                                      border: Border.all(color: AppColors.orange.withAlpha(100)),
                                                      color: AppColors.orange.withAlpha(20),
                                                    ),
                                                    child: const Icon(
                                                      Icons.warning_amber_rounded,
                                                      size: 16,
                                                      color: AppColors.orange,
                                                    ),
                                                  ),
                                                ),
                                              ],
                                            ],
                                          ),
                                          if (!isFree &&
                                              (item.siteName?.isNotEmpty == true ||
                                                  (item.scheduleFrom != null && item.scheduleTo != null))) ...[
                                            const Gap(Spacing.medium),
                                            Container(
                                              padding: const EdgeInsets.all(Spacing.small),
                                              decoration: BoxDecoration(
                                                color: Theme.of(context).colorScheme.surface.withAlpha(150),
                                                borderRadius: BorderRadius.circular(12),
                                                border: Border.all(
                                                  color: Theme.of(context).colorScheme.outlineVariant.withAlpha(50),
                                                ),
                                              ),
                                              child: Column(
                                                crossAxisAlignment: CrossAxisAlignment.start,
                                                children: [
                                                  if (item.siteName?.isNotEmpty == true) ...[
                                                    Row(
                                                      crossAxisAlignment: CrossAxisAlignment.center,
                                                      children: [
                                                        Container(
                                                          padding: const EdgeInsets.all(6),
                                                          decoration: BoxDecoration(
                                                            color: Theme.of(
                                                              context,
                                                            ).colorScheme.secondaryContainer.withAlpha(100),
                                                            shape: BoxShape.circle,
                                                          ),
                                                          child: Icon(
                                                            Icons.business_outlined,
                                                            size: 16,
                                                            color: Theme.of(context).colorScheme.onPrimaryContainer,
                                                          ),
                                                        ),
                                                        const Gap(Spacing.small),
                                                        Expanded(
                                                          child: Text(
                                                            item.siteName!,
                                                            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                                              color: Theme.of(context).colorScheme.onSurface,
                                                              fontWeight: FontWeight.w500,
                                                            ),
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                    const Gap(Spacing.small),
                                                  ],
                                                  if (item.scheduleFrom != null && item.scheduleTo != null) ...[
                                                    Row(
                                                      crossAxisAlignment: CrossAxisAlignment.center,
                                                      children: [
                                                        Container(
                                                          padding: const EdgeInsets.all(6),
                                                          decoration: BoxDecoration(
                                                            color: Theme.of(
                                                              context,
                                                            ).colorScheme.secondaryContainer.withAlpha(100),
                                                            shape: BoxShape.circle,
                                                          ),
                                                          child: Icon(
                                                            Icons.calendar_month_outlined,
                                                            size: 16,
                                                            color: Theme.of(context).colorScheme.onPrimaryContainer,
                                                          ),
                                                        ),
                                                        const Gap(Spacing.small),
                                                        Expanded(
                                                          child: Text(
                                                            '${context.localizations.from}: ${(item.scheduleFrom ?? DateTime.now()).convertUtcToZone(timezone, 'MMM dd, yyyy')}  •  ${context.localizations.to}: ${(item.scheduleTo ?? DateTime.now()).convertUtcToZone(timezone, 'MMM dd, yyyy')}',
                                                            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                                              color: Theme.of(context).colorScheme.onSurface,
                                                              fontWeight: FontWeight.w500,
                                                            ),
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                  ],
                                                ],
                                              ),
                                            ),
                                          ],
                                        ],
                                      ),
                                    );
                                  },
                                ),
                              );
                            },
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
    );
    if (!showWorkforceTabs) return page;
    return DefaultTabController(length: 4, initialIndex: _workforceTab, child: page);
  }

  void _onWorkforceTabChanged(int index, EmployeeAvailabilityBloc bloc) {
    if (_workforceTab == index) return;
    setState(() => _workforceTab = index);
    if (index == 2 || index == 3) return;

    final targetType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
    if (bloc.state.assigneeUserType == targetType) {
      _searchController.text = bloc.state.search;
      _selectedDaysLeft = bloc.state.daysLeft == 'All' ? '' : bloc.state.daysLeft;
      return;
    }

    setState(() {
      _selectedDaysLeft = '';
      _searchController.clear();
    });
    bloc.add(ChangeEmployeeAvailabilityWorkforce(targetType));
  }

  Future<String?> _openFilterSheet({String? selectedDaysLeft, VoidCallback? onClearFilter}) async {
    String? tempDaysLeft = selectedDaysLeft;
    final l10n = context.localizations;

    final Map<String, String> daysMap = {
      '': l10n.all,
      'free': l10n.freeEmployee,
      '1': l10n.day1,
      '2': l10n.day2,
      '3': l10n.day3,
      '4': l10n.day4,
      '5': l10n.day5,
      '6': l10n.day6,
      '7': l10n.day7,
    };

    return showModalBottomSheet<String?>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (dialogContext) {
        return StatefulBuilder(
          builder: (ctx, setState) {
            return CommonFilterBottomSheet(
              title: l10n.filter,
              subtitle: l10n.availability,
              onClear: onClearFilter != null
                  ? () {
                      onClearFilter();
                      ctx.pop();
                    }
                  : null,
              onApply: () => ctx.pop(tempDaysLeft),
              child: Column(
                spacing: Spacing.medium,
                mainAxisSize: MainAxisSize.min,
                children: [
                  InputFieldDecoration(
                    labelText: l10n.availability,
                    child: CustomDropDown(
                      items: daysMap.values.toList(),
                      value: daysMap[tempDaysLeft ?? ''] ?? l10n.all,
                      onChanged: (value) {
                        setState(() {
                          tempDaysLeft = daysMap.entries.firstWhere((e) => e.value == value).key;
                        });
                      },
                      hintText: l10n.selectAvailability,
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }
}

class EmployeeAvailabilityShimmer extends StatelessWidget {
  const EmployeeAvailabilityShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final w = context.width;
    return CommonCard(
      padding: const EdgeInsets.all(Spacing.medium),
      child: Row(
        children: [
          const IconShimmer(size: 48),
          const Gap(Spacing.medium),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [TextShimmer(width: w * 0.35)],
            ),
          ),
          const BoxShimmer(width: 80, height: 30, radius: 24),
        ],
      ),
    );
  }
}
