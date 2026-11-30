import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/employee_availability_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/home/security/widgets/employee_availability_overview_cubit.dart';
import 'package:security_saas/src/utils/enum.dart';

class EmployeeAvailabilityOverviewWidget extends StatelessWidget {
  const EmployeeAvailabilityOverviewWidget({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<EmployeeAvailabilityOverviewCubit, EmployeeAvailabilityOverviewState>(
      builder: (context, state) {
        if (state.status is ProgressStatusProcessing && state.freeGuards.isEmpty && state.freeingGuards.isEmpty) {
          return BoxShimmer(width: MediaQuery.of(context).size.width, height: 200);
        }

        final bool isTablet = MediaQuery.of(context).size.width > 600;
        final l10n = context.localizations;
        final isSupervisorWorkforce = state.assigneeUserType == UserType.siteSupervisor.value;
        final willBeFreeTitle = isSupervisorWorkforce ? l10n.supervisorWillBeFree : l10n.employeeWillBeFree;
        final freeTitle = isSupervisorWorkforce
            ? l10n.freeSiteSupervisors
            : (isTablet ? l10n.freeEmployee : l10n.freeEmployees);
        final workforceQuery = isSupervisorWorkforce ? '?workforce=siteSupervisor' : '';

        Widget buildTables() {
          if (isTablet) {
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: _buildSection(
                    context,
                    willBeFreeTitle,
                    state.freeingGuards,
                    workforceQuery,
                    isSupervisorWorkforce,
                  ),
                ),
                const Gap(Spacing.large),
                Expanded(
                  child: _buildSection(context, freeTitle, state.freeGuards, workforceQuery, isSupervisorWorkforce),
                ),
              ],
            );
          } else {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildSection(context, willBeFreeTitle, state.freeingGuards, workforceQuery, isSupervisorWorkforce),
                const Gap(Spacing.large),
                _buildSection(context, freeTitle, state.freeGuards, workforceQuery, isSupervisorWorkforce),
              ],
            );
          }
        }

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(l10n.employeeAvailability, style: context.textTheme.bodyLarge),
            const Gap(Spacing.normal),
            DefaultTabController(
              length: 2,
              initialIndex: isSupervisorWorkforce ? 1 : 0,
              child: FillTabBar(
                onTap: (index) {
                  context.read<EmployeeAvailabilityOverviewCubit>().fetchOverview(
                    assigneeUserType: index == 1 ? UserType.siteSupervisor.value : UserType.guard.value,
                  );
                },
                tabs: [
                  Tab(text: l10n.employees),
                  Tab(text: l10n.siteSupervisors),
                ],
              ),
            ),
            const Gap(Spacing.medium),
            buildTables(),
          ],
        );
      },
    );
  }

  Widget _buildSection(
    BuildContext context,
    String title,
    List<EmployeeAvailabilityResponse> data,
    String workforceQuery,
    bool isSupervisorWorkforce,
  ) {
    final visibleData = data.take(4).toList();
    final hasMore = data.length > 4;

    return CommonCard(
      padding: const EdgeInsets.all(Spacing.medium),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header row: title + count badge
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [Text(title, style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold))],
          ),
          const Gap(Spacing.medium),

          // Empty state
          if (data.isEmpty)
            Center(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: Spacing.large),
                child: Text(
                  isSupervisorWorkforce
                      ? context.localizations.noSiteSupervisorsMatchAvailability
                      : context.localizations.noEmployeesFound,
                  style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurfaceVariant),
                ),
              ),
            )
          else
            Column(
              children: [
                ...visibleData.map((item) => _buildGuardItem(context, item)),

                if (hasMore) ...[
                  const Gap(Spacing.small),
                  SizedBox(
                    width: double.infinity,
                    child: TextButton(
                      onPressed: () => context.push('${context.currentPath}/employee-availability$workforceQuery'),
                      style: TextButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                          side: BorderSide(color: context.colorScheme.primary.withAlpha(80)),
                        ),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            context.localizations.viewMore,
                            style: context.textTheme.bodySmall?.copyWith(
                              color: context.colorScheme.primary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const Gap(4),
                          Icon(Icons.arrow_forward_rounded, size: 16, color: context.colorScheme.primary),
                        ],
                      ),
                    ),
                  ),
                ],
              ],
            ),
        ],
      ),
    );
  }

  Widget _buildGuardItem(BuildContext context, EmployeeAvailabilityResponse item) {
    final isFree = item.status?.toLowerCase() == 'free';

    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.medium),
      child: Row(
        children: [
          // Avatar circle with first letter
          Container(
            height: 38,
            width: 38,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(width: 0.3, color: context.colorScheme.onPrimaryContainer),
            ),
            child: Center(
              child: Text(
                item.guardName?.isNotEmpty == true ? item.guardName![0].toUpperCase() : 'G',
                style: TextStyle(
                  color: Theme.of(context).colorScheme.onPrimaryContainer,
                  fontWeight: FontWeight.bold,
                  fontSize: 16,
                ),
              ),
            ),
          ),
          const Gap(Spacing.small),

          // Guard name
          Expanded(
            child: Text(
              item.guardName ?? context.localizations.unknown,
              style: context.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          const Gap(Spacing.small),

          // Status badge: Free / days left
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: isFree ? AppColors.green.withAlpha(20) : AppColors.orange.withAlpha(20),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: isFree ? AppColors.green.withAlpha(100) : AppColors.orange.withAlpha(100)),
            ),
            child: Text(
              isFree
                  ? context.localizations.freeEmployee
                  : (item.daysLeft == 1
                        ? context.localizations.day1
                        : item.daysLeft == 2
                        ? context.localizations.day2
                        : item.daysLeft == 3
                        ? context.localizations.day3
                        : item.daysLeft == 4
                        ? context.localizations.day4
                        : item.daysLeft == 5
                        ? context.localizations.day5
                        : item.daysLeft == 6
                        ? context.localizations.day6
                        : item.daysLeft == 7
                        ? context.localizations.day7
                        : (item.daysLeft == null || item.daysLeft == 0)
                        ? context.localizations.endsToday
                        : '${item.daysLeft} ${context.localizations.days}'),
              style: TextStyle(
                color: isFree ? AppColors.green : AppColors.orange,
                fontSize: 11,
                fontWeight: FontWeight.bold,
              ),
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
                boxShadow: [BoxShadow(color: Colors.black.withAlpha(20), blurRadius: 8, offset: const Offset(0, 4))],
              ),
              textStyle: TextStyle(
                color: Theme.of(context).colorScheme.onInverseSurface,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
              message: item.gapFreeDays == 1
                  ? context.localizations.freeDayBeforeNextScheduling(1)
                  : context.localizations.freeDaysBeforeNextScheduling(item.gapFreeDays!),
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: AppColors.orange.withAlpha(100)),
                  color: AppColors.orange.withAlpha(20),
                ),
                child: const Icon(Icons.warning_amber_rounded, size: 14, color: AppColors.orange),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
