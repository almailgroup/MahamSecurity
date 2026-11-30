import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/company_leave_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/security_leave_screen.dart';

/// Site supervisor leave: employee requests they manage, and their own leave.
class SiteSupervisorLeaveScreen extends StatelessWidget {
  const SiteSupervisorLeaveScreen({super.key, this.initialSite});

  final SiteData? initialSite;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: CustomAppBar(title: localizations.leave),
        body: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, Spacing.xSmall),
              child: FillTabBar(
                isScrollable: true,
                tabs: [
                  Tab(
                    child: TabBadgeText(
                      text: '${localizations.employee} ${localizations.leave}',
                      count: dashboardSummary?.pendingLeaveRequests,
                    ),
                  ),
                  Tab(
                    child: TabBadgeText(
                      text: '${localizations.siteSupervisor} ${localizations.leave}',
                      count: dashboardSummary?.pendingLeaveRequestsSiteSupervisors,
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: TabBarView(
                children: [
                  CompanyLeaveScreen(initialSite: initialSite, embedded: true),
                  const SecurityLeaveScreen(embedded: true, personalLeave: true),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
