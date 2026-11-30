import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/site_detail/widgets/widgets.dart';

class SiteDetailView extends StatelessWidget {
  const SiteDetailView({super.key, required this.site});

  final SiteData site;

  String _basePath(BuildContext context) {
    final parts = context.currentPath.split('/');
    final idx = parts.indexOf('create-site-list');
    if (idx != -1) {
      return parts.sublist(0, idx).join('/');
    }
    return parts.sublist(0, 2).join('/');
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: site.name ?? l10n.siteDetails),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: PaddingValue.large,
          children: [
            SiteHeaderCard(site: site),
            if (site.id.isNotEmpty) ...[
              const Gap(Spacing.large),
              SiteQrCodeCard(site: site),
            ],
            const Gap(Spacing.xLarge),
            Text(l10n.mainFeatures, style: context.textTheme.bodyLarge),
            const Gap(Spacing.normal),
            _buildActionsGrid(context),
            Gap(context.bottomPadding),
          ],
        ),
      ),
    );
  }

  Widget _buildActionsGrid(BuildContext context) {
    final l10n = context.localizations;
    final basePath = _basePath(context);
    final profilePrefix = basePath.endsWith('/profile'  ) ? basePath : '$basePath/profile';

    final modules = [
      _ModuleItem(
        icon: SvgIcons.icnMultiPerson,
        label: l10n.employee,
        onTap: () => context.push('$basePath/guard-list', extra: site),
      ),
      _ModuleItem(
        icon: SvgIcons.icnShift,
        label: l10n.shifting,
        onTap: () => context.push('$basePath/shifting-list', extra: site),
      ),
      _ModuleItem(
        icon: SvgIcons.icnMultiPerson,
        label: l10n.assignEmployeeScheduling,
        onTap: () => context.push('$basePath/schedule-list', extra: site),
      ),
      _ModuleItem(
        icon: SvgIcons.icnTask,
        label: l10n.task,
        onTap: () => context.push('$basePath/task-list', extra: site),
      ),
      _ModuleItem(
        icon: SvgIcons.icnLeave,
        label: l10n.leave,
        onTap: () => context.push('$profilePrefix/leave', extra: site),
      ),
      _ModuleItem(
        icon: SvgIcons.icnCalendar,
        label: l10n.attendance,
        onTap: () => context.push('$profilePrefix/attendance', extra: site),
      ),
      _ModuleItem(
        icon: SvgIcons.icnVisitorLog,
        label: l10n.visitorLog,
        onTap: () => context.push('$basePath/visitor-log', extra: site),
      ),
      _ModuleItem(
        icon: SvgIcons.incidentReport,
        label: l10n.incidentReports,
        onTap: () => context.push('$profilePrefix/incident-reports', extra: site),
      ),
      _ModuleItem(
        icon: SvgIcons.icnNote,
        label: l10n.notes,
        onTap: () => context.push('$profilePrefix/employee-notes', extra: site),
      ),
      _ModuleItem(
        icon: SvgIcons.icnSupport,
        label: l10n.complaintList,
        onTap: () => context.push('$profilePrefix/complaint', extra: site),
      ),
    ];

    return Wrap(
      spacing: Spacing.medium,
      runSpacing: Spacing.medium,
      children: modules
          .map(
            (m) => SiteModuleActionCard(
              icon: m.icon,
              label: m.label,
              onTap: m.onTap,
            ),
          )
          .toList(),
    );
  }
}

class _ModuleItem {
  const _ModuleItem({required this.icon, required this.label, required this.onTap});
  final String icon;
  final String label;
  final VoidCallback onTap;
}
