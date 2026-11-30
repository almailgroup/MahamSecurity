import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/leave_policy_bloc.dart';
import 'logic/leave_policy_event.dart';
import 'logic/leave_policy_state.dart';

class LeavePolicyView extends StatelessWidget {
  const LeavePolicyView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => LeavePolicyBloc(
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _LeavePolicyView(),
    );
  }
}

class _LeavePolicyView extends StatefulWidget {
  const _LeavePolicyView();

  @override
  State<_LeavePolicyView> createState() => _LeavePolicyViewState();
}

class _LeavePolicyViewState extends State<_LeavePolicyView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    final bloc = context.read<LeavePolicyBloc>();
    final customState = bloc.state as LeavePolicyState;
    _searchController = TextEditingController(text: customState.search);
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  bool _canManage(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((v) => v.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((v) => v.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((e) => e.value == userData?.userType);
    return {UserType.companyRole}.contains(userType)
        ? rolePermissionList.contains(RolePermissionEnum.leavePolicyUpsert.key) &&
              rolePermissionList.contains(RolePermissionEnum.leavePolicyList.key)
        : userType == UserType.company;
  }

  bool _canView(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((v) => v.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((v) => v.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((e) => e.value == userData?.userType);
    return {UserType.companyRole}.contains(userType)
        ? rolePermissionList.contains(RolePermissionEnum.leavePolicyList.key)
        : true;
  }

  Future<void> _openFilterDialog() async {
    final bloc = context.read<LeavePolicyBloc>();
    final customState = bloc.state as LeavePolicyState;
    final currentOption = customState.leaveYearType;

    final selected = await showModalBottomSheet<String?>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _LeavePolicyFilterDialog(selectedOption: currentOption),
    );
    if (!mounted || selected == currentOption) return;
    bloc.add(FilterPoliciesEvent(selected));
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final canManage = _canManage(context);
    final canView = _canView(context);
    final bloc = context.read<LeavePolicyBloc>();
    final mediaQueryPadding = context.mediaQueryPadding;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.leavePolicy),
      body: !canView
          ? const AccessDeniedView()
          : SafeArea(
              top: false,
              child: Column(
                children: [
                  // ── Search + Filter ────────────────────────────────────
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                    child: SearchTextField(
                      controller: _searchController,
                      onChanged: (value) => bloc.add(SearchPoliciesEvent(value)),
                      onTapFilter: _openFilterDialog,
                    ),
                  ),

                  // ── Content ────────────────────────────────────────────
                  Expanded(
                    child: BlocBuilder<LeavePolicyBloc, PaginationListState<CustomLeavePolicy>>(
                      builder: (context, state) {
                        final loading = state.loading;
                        final policies = state.data;

                        if (loading && policies.isEmpty) {
                          return Scrollbar(
                            child: ListView.separated(
                              physics: const NeverScrollableScrollPhysics(),
                              padding: EdgeInsets.only(
                                left: Spacing.large,
                                right: Spacing.large,
                                top: Spacing.xSmall,
                                bottom: mediaQueryPadding.bottom + Spacing.normal,
                              ),
                              itemCount: 5,
                              separatorBuilder: (context, index) => const Gap(Spacing.normal),
                              itemBuilder: (context, index) => const LeavePolicyShimmer(),
                            ),
                          );
                        }

                        if (policies.isEmpty) {
                          return RefreshIndicator(
                            onRefresh: () async {
                              bloc.add(const RefreshPaginationList());
                            },
                            child: ListView(
                              physics: const AlwaysScrollableScrollPhysics(),
                              children: [
                                SizedBox(
                                  height: MediaQuery.of(context).size.height * 0.5,
                                  child: _EmptyPolicies(canManage: canManage),
                                ),
                              ],
                            ),
                          );
                        }

                        final showLoader = !state.reachAtEnd && policies.isNotEmpty && !loading;

                        return RefreshIndicator(
                          displacement: mediaQueryPadding.top + Spacing.small,
                          onRefresh: () async {
                            bloc.add(const RefreshPaginationList());
                          },
                          child: LoadMoreListener(
                            onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                            child: _PolicyList(
                              policies: policies,
                              showLoader: showLoader,
                              onView: (policy) => context.push('${context.currentPath}/details', extra: policy),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),

      // ── FAB ─────────────────────────────────────────────────────────
      floatingActionButton: !canManage
          ? null
          : CommonFloatingButton(
              onPressed: () => context.push('${context.currentPath}/add-leave-policy').then((v) {
                if (v == true && mounted) {
                  bloc.add(const RefreshPaginationList());
                }
              }),
            ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Filter Dialog
// ─────────────────────────────────────────────────────────────────────────────

class _LeavePolicyFilterDialog extends StatefulWidget {
  const _LeavePolicyFilterDialog({required this.selectedOption});

  final String? selectedOption;

  @override
  State<_LeavePolicyFilterDialog> createState() => _LeavePolicyFilterDialogState();
}

class _LeavePolicyFilterDialogState extends State<_LeavePolicyFilterDialog> {
  late String? _selectedOption;

  @override
  void initState() {
    super.initState();
    _selectedOption = widget.selectedOption;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final options = <String?>[null, '1', '2', '3'];

    return CommonFilterBottomSheet(
      title: l10n.filter,
      subtitle: l10n.leavePolicy,
      onClear: () => context.pop(null),
      onApply: () => context.pop(_selectedOption),
      child: Column(
        spacing: Spacing.medium,
        mainAxisSize: MainAxisSize.min,
        children: [
          InputFieldDecoration(
            labelText: l10n.leaveYearType,
            child: CustomDropDown<String?>(
              dropDownPadding: false,
              items: options,
              value: _selectedOption,
              itemModel: (value) => switch (value) {
                '1' => l10n.calendarYear,
                '2' => l10n.financialYear,
                '3' => l10n.anniversaryYear,
                _ => l10n.all,
              },
              onChanged: (value) => setState(() => _selectedOption = value),
              hintText: l10n.leaveYearType,
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Policy List
// ─────────────────────────────────────────────────────────────────────────────

class _PolicyList extends StatelessWidget {
  const _PolicyList({required this.policies, required this.onView, required this.showLoader});

  final List<CustomLeavePolicy> policies;
  final ValueChanged<CustomLeavePolicy> onView;
  final bool showLoader;

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;

    return Scrollbar(
      child: ListView.separated(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.only(
          left: Spacing.large,
          right: Spacing.large,
          top: Spacing.xSmall,
          bottom: mediaQueryPadding.bottom + Spacing.normal,
        ),
        itemCount: policies.length + (showLoader ? 1 : 0),
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
        itemBuilder: (context, index) {
          if (index == policies.length) {
            return const Padding(
              padding: EdgeInsets.symmetric(vertical: Spacing.medium),
              child: Center(child: LoadingIndicator(size: 30)),
            );
          }
          final policy = policies[index];
          return TweenAnimationBuilder<double>(
            duration: Duration(milliseconds: 350 + (index * 50).clamp(0, 300)),
            tween: Tween(begin: 0.0, end: 1.0),
            builder: (context, value, child) {
              return Opacity(
                opacity: value,
                child: Transform.translate(offset: Offset(0, 15 * (1 - value)), child: child),
              );
            },
            child: _PolicyCard(policy: policy, onTap: () => onView(policy), serialNumber: index + 1),
          );
        },
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Policy Card
// ─────────────────────────────────────────────────────────────────────────────

class _PolicyCard extends StatelessWidget {
  const _PolicyCard({required this.policy, required this.onTap, required this.serialNumber});

  final CustomLeavePolicy policy;
  final VoidCallback onTap;
  final int serialNumber;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return InkWell(
      onTap: onTap,
      borderRadius: ShapeBorderRadius.medium,
      child: Container(
        decoration: BoxDecoration(
          color: colorScheme.surface,
          borderRadius: ShapeBorderRadius.medium,
          border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
          boxShadow: [
            BoxShadow(color: colorScheme.shadow.applyOpacity(0.03), blurRadius: 10, offset: const Offset(0, 4)),
          ],
        ),
        child: Padding(
          padding: const EdgeInsets.all(Spacing.normal),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // ── Header Row ───────────────────────────────────────────
              Row(
                children: [
                  Container(
                    width: 3.5,
                    height: 16,
                    decoration: BoxDecoration(
                      color: colorScheme.onPrimaryContainer,
                      borderRadius: BorderRadius.circular(1.5),
                    ),
                  ),
                  const Gap(Spacing.small),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: colorScheme.onPrimaryContainer.applyOpacity(0.08),
                      borderRadius: ShapeBorderRadius.small,
                    ),
                    child: Text(
                      '#$serialNumber',
                      style: textTheme.labelSmall?.copyWith(
                        color: colorScheme.onPrimaryContainer,
                        fontWeight: FontWeight.bold,
                        fontSize: 10,
                      ),
                    ),
                  ),
                  const Gap(Spacing.small),
                  Expanded(
                    child: Text(
                      policy.policyName,
                      style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800, fontSize: 14.00),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const Gap(Spacing.small),
                  // Year-type badge
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 4),
                    decoration: BoxDecoration(
                      color: colorScheme.onPrimaryContainer,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.15)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 5,
                          height: 5,
                          decoration: BoxDecoration(color: colorScheme.surface, shape: BoxShape.circle),
                        ),
                        const Gap(6),
                        Text(
                          switch (policy.leaveYearType) {
                            'Calendar year' => context.localizations.calendarYear,
                            'Financial year' => context.localizations.financialYear,
                            'Anniversary' => context.localizations.anniversaryYear,
                            _ => policy.leaveYearType,
                          },
                          style: textTheme.labelSmall?.copyWith(
                            color: colorScheme.surface,
                            fontWeight: FontWeight.w700,
                            fontSize: 10,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Gap(Spacing.small),
                  InkWell(
                    onTap: onTap,
                    borderRadius: ShapeBorderRadius.small,
                    child: Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: colorScheme.primary.applyOpacity(0.08),
                        borderRadius: ShapeBorderRadius.small,
                      ),
                      child: SvgImageFromAsset.square(SvgIcons.icnEye, size: 16, color: colorScheme.onPrimaryContainer),
                    ),
                  ),
                ],
              ),

              const CommonDivider(),

              // ── Meta row ─────────────────────────────────────────────
              Wrap(
                spacing: Spacing.normal,
                runSpacing: Spacing.normal,
                children: [
                  _MetaTile(
                    icon: Icons.groups_outlined,
                    label: context.localizations.appliesTo,
                    value: switch (policy.applicableFor) {
                      2 => context.localizations.site,
                      3 => context.localizations.both,
                      _ => context.localizations.employee,
                    },
                  ),
                  _MetaTile(
                    icon: Icons.today_outlined,
                    label: context.localizations.totalLeave,
                    value: policy.totalLeaves.toString(),
                  ),
                  if (policy.startDate != null)
                    _MetaTile(
                      icon: Icons.calendar_month_outlined,
                      label: context.localizations.startDate,
                      value: policy.startDate!,
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Meta Tile
// ─────────────────────────────────────────────────────────────────────────────

class _MetaTile extends StatelessWidget {
  const _MetaTile({required this.icon, required this.label, required this.value});

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest.applyOpacity(0.3),
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.06)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 15, color: colorScheme.onPrimaryContainer),
          const Gap(8),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                label,
                style: textTheme.labelSmall?.copyWith(
                  color: colorScheme.onPrimaryContainer,
                  fontSize: 9,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.3,
                ),
              ),
              const Gap(1),
              Text(
                value,
                style: textTheme.bodySmall?.copyWith(
                  fontWeight: FontWeight.w700,
                  color: colorScheme.onPrimaryContainer,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Empty State
// ─────────────────────────────────────────────────────────────────────────────

class _EmptyPolicies extends StatelessWidget {
  const _EmptyPolicies({required this.canManage});

  final bool canManage;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xxLarge),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            LottieBuilder.asset(LottieFiles.emptyView, height: 180, fit: BoxFit.contain),
            const Gap(Spacing.large),
            Text(
              context.localizations.noLeavePolicyFound,
              style: textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
              textAlign: TextAlign.center,
            ),
            const Gap(Spacing.small),
            Text(
              canManage
                  ? context.localizations.noLeavePolicyCreatedYet
                  : context.localizations.companyHasNotAddedLeavePolicyYet,
              style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface.applyOpacity(0.55)),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

class LeavePolicyShimmer extends StatelessWidget {
  const LeavePolicyShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return Container(
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
        boxShadow: [
          BoxShadow(color: colorScheme.shadow.applyOpacity(0.03), blurRadius: 10, offset: const Offset(0, 4)),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(Spacing.normal),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 3.5,
                  height: 16,
                  decoration: BoxDecoration(
                    color: colorScheme.primary.applyOpacity(0.3),
                    borderRadius: BorderRadius.circular(1.5),
                  ),
                ),
                const Gap(Spacing.small),
                const Expanded(child: TextShimmer(width: 120)),
                const Gap(Spacing.small),
                const BoxShimmer(width: 70, height: 22, radius: 20),
                const Gap(Spacing.small),
                const BoxShimmer(width: 28, height: 28, radius: 8),
              ],
            ),
            const CommonDivider(),
            const Wrap(
              spacing: Spacing.normal,
              runSpacing: Spacing.normal,
              children: [_MetaTileShimmer(), _MetaTileShimmer(), _MetaTileShimmer()],
            ),
          ],
        ),
      ),
    );
  }
}

class _MetaTileShimmer extends StatelessWidget {
  const _MetaTileShimmer();

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest.applyOpacity(0.3),
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.06)),
      ),
      child: const Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconShimmer(size: 15),
          Gap(8),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [TextShimmer(width: 50), Gap(2), TextShimmer(width: 30)],
          ),
        ],
      ),
    );
  }
}
