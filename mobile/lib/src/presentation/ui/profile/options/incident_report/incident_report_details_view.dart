import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_entry.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/logic/incident_report_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class IncidentReportDetailsView extends StatelessWidget {
  const IncidentReportDetailsView({super.key, required this.args, this.reportType});

  final IncidentReportResponseData args;
  final int? reportType;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => IncidentReportDetailsCubit(
        taskRepository: RepositoryProvider.of(context),
        args: args,
        reportType: reportType,
      ),
      child: const _IncidentReportDetailsBody(),
    );
  }
}

class _IncidentReportDetailsBody extends StatelessWidget {
  const _IncidentReportDetailsBody();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final report = context.select<IncidentReportDetailsCubit, IncidentReportResponseData>(
      (value) => value.state.report,
    );
    final loading = context.select<IncidentReportDetailsCubit, bool>((value) => value.state.loading);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final showReporterInfo = userType == UserType.company || userType == UserType.companyRole;
    final languageCode = context.select<LocalizationBloc, String>(
      (bloc) => bloc.state.selectedLanguage.languageCode,
    );
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;
    final hasDocs = report.document?.isNotEmpty ?? false;
    final companyStatus = report.resolvedCompanyStatus;
    final siteStatus = report.resolvedSiteStatus;
    final assignedTo = report.assignedToLabel(l10n.sitesManagement);
    final siteResponses = report.visibleSiteResponses;
    final companyResponses = report.visibleCompanyResponses;

    return Scaffold(
      appBar: CustomAppBar(title: l10n.incidentReportDetails),
      body: SafeArea(
        top: false,
        child: Stack(
          children: [
            SingleChildScrollView(
              padding: const EdgeInsets.all(Spacing.large),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  CommonCard(
                    child: Padding(
                      padding: PaddingValue.medium,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            report.subject ?? '-',
                            style: textTheme.titleMedium?.copyWith(
                              color: scheme.onSurface,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const Gap(Spacing.small),
                          Wrap(
                            spacing: Spacing.small,
                            runSpacing: Spacing.small,
                            children: [
                              IncidentReportStatusChip(label: l10n.status, value: companyStatus),
                              if (report.showsSiteStatus &&
                                  ((report.siteStatus ?? '').trim().isNotEmpty ||
                                      (report.siteResponse?.isNotEmpty ?? false)))
                                IncidentReportStatusChip(label: l10n.siteStatus, value: siteStatus),
                            ],
                          ),
                          if (showReporterInfo) ...[
                            const Gap(Spacing.medium),
                            if ((report.guardId?.name ?? '').isNotEmpty) ...[
                              Text(l10n.employee, style: textTheme.titleSmall),
                              const Gap(Spacing.small),
                              Text(report.guardId!.name, style: textTheme.bodyMedium),
                              const Gap(Spacing.small),
                            ],
                            if ((report.siteId?.name ?? '').isNotEmpty) ...[
                              Text(l10n.sitesManagement, style: textTheme.titleSmall),
                              const Gap(Spacing.small),
                              Text(report.siteId!.name, style: textTheme.bodyMedium),
                              const Gap(Spacing.small),
                            ],
                            if ((report.siteSupervisors ?? const []).any((supervisor) => (supervisor.name).trim().isNotEmpty)) ...[
                              Text(l10n.siteSupervisor, style: textTheme.titleSmall),
                              const Gap(Spacing.small),
                              Text(
                                report.siteSupervisors!
                                    .map((supervisor) => supervisor.name.trim())
                                    .where((name) => name.isNotEmpty)
                                    .join(', '),
                                style: textTheme.bodyMedium,
                              ),
                              const Gap(Spacing.small),
                            ],
                          ],
                          if (userType == UserType.siteSupervisor && (report.siteId?.name ?? '').trim().isNotEmpty) ...[
                            const Gap(Spacing.medium),
                            Text(l10n.site, style: textTheme.titleSmall),
                            const Gap(Spacing.small),
                            Text(report.siteId!.name, style: textTheme.bodyMedium),
                          ],
                          const Gap(Spacing.medium),
                          Text(l10n.assignedToLabel, style: textTheme.titleSmall),
                          const Gap(Spacing.small),
                          Text(assignedTo, style: textTheme.bodyMedium),
                          const Gap(Spacing.medium),
                          Text(l10n.incidentType, style: textTheme.titleSmall),
                          const Gap(Spacing.small),
                          Text(
                            incidentTypeLabel(report.incidentType, languageCode),
                            style: textTheme.bodyMedium,
                          ),
                          if (report.incidentDate != null) ...[
                            const Gap(Spacing.medium),
                            Text(l10n.incidentDateTime, style: textTheme.titleSmall),
                            const Gap(Spacing.small),
                            Text(
                              formatIncidentReportDateTime(context, report.incidentDate),
                              style: textTheme.bodyMedium,
                            ),
                          ],
                          const Gap(Spacing.medium),
                          Text(l10n.description, style: textTheme.titleSmall),
                          const Gap(Spacing.small),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(color: scheme.surface, borderRadius: BorderRadius.circular(8)),
                            child: Text(report.description ?? '-', style: textTheme.bodyMedium),
                          ),
                          const Gap(Spacing.medium),
                          Text(
                            '${l10n.createdDate}: ${formatIncidentReportDateTime(context, report.createdAt)}',
                            style: textTheme.bodySmall,
                          ),
                          if (report.updatedAt != null) ...[
                            const Gap(Spacing.xSmall),
                            Text(
                              '${l10n.updatedDate}: ${formatIncidentReportDateTime(context, report.updatedAt)}',
                              style: textTheme.bodySmall,
                            ),
                          ],
                          if ((report.address?.fullAddress ?? '').isNotEmpty) ...[
                            const Gap(Spacing.medium),
                            Text(l10n.locationInformation, style: textTheme.titleSmall),
                            const Gap(Spacing.small),
                            Text(report.address!.fullAddress!, style: textTheme.bodyMedium),
                          ],
                          if (hasDocs) ...[
                            const Gap(Spacing.medium),
                            Text(l10n.attachments(report.document!.length), style: textTheme.titleSmall),
                            const Gap(Spacing.small),
                            BuildFileGrid(
                              showUploadFileButton: false,
                              showRemoveImageButton: false,
                              onDocumentTap: (filePath) =>
                                  context.push('${context.currentPath}/document-view', extra: filePath),
                              onRemoveFile: (_) {},
                              selectImageList: report.document!.map((e) => e.fileUrl).toList(),
                              onAddMoreDocuments: () {},
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                  if (companyResponses.isNotEmpty) ...[
                    const Gap(Spacing.large),
                    IncidentReportResponseSection(
                      title: l10n.incidentReportCompanyResponse,
                      responses: companyResponses,
                    ),
                  ],
                  if (siteResponses.isNotEmpty) ...[
                    const Gap(Spacing.large),
                    IncidentReportResponseSection(title: l10n.siteResponse, responses: siteResponses),
                  ],
                ],
              ),
            ),
            if (loading)
              const Positioned(
                top: Spacing.small,
                left: 0,
                right: 0,
                child: Center(child: LinearProgressIndicator(minHeight: 2)),
              ),
          ],
        ),
      ),
    );
  }

}

class IncidentReportStatusChip extends StatelessWidget {
  const IncidentReportStatusChip({super.key, required this.label, required this.value});

  final String label;
  final String? value;

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final actColor = actionColor(scheme, value);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7))),
        const Gap(Spacing.xSmall),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
          decoration: BoxDecoration(
            color: actColor.applyOpacity(0.12),
            borderRadius: BorderRadius.circular(Spacing.xSmall),
            border: Border.all(color: actColor),
          ),
          child: Text(
            actionLabel(l10n, value),
            style: textTheme.bodySmall?.copyWith(color: actColor, fontWeight: FontWeight.w500),
          ),
        ),
      ],
    );
  }
}

class IncidentReportResponseSection extends StatelessWidget {
  const IncidentReportResponseSection({super.key, required this.title, required this.responses});

  final String title;
  final List<IncidentReportResponseEntry> responses;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final scheme = context.colorScheme;

    return CommonCard(
      child: Padding(
        padding: PaddingValue.medium,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600, color: scheme.onSurface),
            ),
            const Gap(Spacing.medium),
            ...List.generate(responses.length, (index) {
              final response = responses[index];
              final isLast = index == responses.length - 1;
              return Padding(
                padding: EdgeInsets.only(bottom: isLast ? 0 : Spacing.medium),
                child: IncidentReportResponseCard(response: response),
              );
            }),
          ],
        ),
      ),
    );
  }
}

class IncidentReportResponseCard extends StatelessWidget {
  const IncidentReportResponseCard({super.key, required this.response});

  final IncidentReportResponseEntry response;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;
    final actColor = actionColor(scheme, response.action);
    final actLabels = actionLabel(l10n, response.action);
    final responseText = (response.response ?? '').trim();
    final documents = response.document ?? const [];
    final hasDocuments = documents.isNotEmpty;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(Spacing.medium),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(Spacing.small),
        border: Border.all(color: scheme.outline.applyOpacity(0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l10n.actionStatus, style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7))),
          const Gap(Spacing.xSmall),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
            decoration: BoxDecoration(
              color: actColor.applyOpacity(0.12),
              borderRadius: BorderRadius.circular(Spacing.xSmall),
              border: Border.all(color: actColor),
            ),
            child: Text(
              actLabels,
              style: textTheme.bodySmall?.copyWith(color: actColor, fontWeight: FontWeight.w500),
            ),
          ),
          const Gap(Spacing.medium),
          Text(l10n.responseLabel, style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7))),
          const Gap(Spacing.xSmall),
          Text(responseText.isEmpty ? '-' : responseText, style: textTheme.bodyMedium),
          const Gap(Spacing.medium),
          Text(
            formatIncidentReportDateTime(context, response.updatedAt),
            style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
          ),
          if (hasDocuments) ...[
            const Gap(Spacing.medium),
            Text(l10n.attachments(documents.length), style: textTheme.titleSmall),
            const Gap(Spacing.small),
            BuildFileGrid(
              showUploadFileButton: false,
              showRemoveImageButton: false,
              onDocumentTap: (filePath) => context.push('${context.currentPath}/document-view', extra: filePath),
              onRemoveFile: (_) {},
              selectImageList: documents.map((e) => e.fileUrl).toList(),
              onAddMoreDocuments: () {},
            ),
          ],
        ],
      ),
    );
  }
}

String incidentTypeLabel(IncidentTypeModel? type, String languageCode) {
  final title = type?.title;
  if (type == null || title == null || title.isEmpty) return '-';
  final name = type.localizedName(languageCode).trim();
  if (name.isEmpty) return '-';
  return name;
}

String formatIncidentReportDateTime(BuildContext context, DateTime? value) {
  final commonRepository = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepository.getCompanyTimeZone();
  return (value ?? DateTime.now()).convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a');
}

String actionLabel(AppLocalizations l10n, String? action) {
  final normalized = (action ?? '').replaceAll(RegExp(r'[\s_-]'), '').toLowerCase();
  return switch (normalized) {
    '' || 'pending' => l10n.incidentReportStatusPending,
    'underinvestigation' => l10n.incidentReportStatusUnderInvestigation,
    'close' || 'closed' => l10n.incidentReportStatusClose,
    'rejected' => l10n.incidentReportStatusRejected,
    'resolved' => l10n.incidentReportStatusResolved,
    _ => action?.capitalize ?? l10n.incidentReportStatusPending,
  };
}

Color actionColor(ColorScheme scheme, String? action) {
  final normalized = (action ?? '').replaceAll(RegExp(r'[\s_-]'), '').toLowerCase();
  if (normalized == 'close' || normalized == 'closed' || normalized == 'resolved') {
    return AppColors.green;
  }
  if (normalized == 'underinvestigation') {
    return scheme.onPrimaryContainer;
  }
  if (normalized == 'rejected') {
    return scheme.error;
  }
  return AppColors.orange;
}
