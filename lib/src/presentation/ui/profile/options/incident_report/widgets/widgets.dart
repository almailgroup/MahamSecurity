import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/add_edit/logic/incident_report_form_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/add_edit/logic/incident_report_form_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/company_response/logic/company_incident_response_form_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/company_response/logic/company_incident_response_form_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/logic/incident_report_assign_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/logic/incident_report_assign_state.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

import '../../../../../presentation.dart';

const int _maxIncidentReportFiles = 5;

String? incidentReportStatusApiValue(AppLocalizations l10n, String? label) {
  if (label == null || label == l10n.all) return null;
  if (label == l10n.incidentReportStatusPending) return 'pending';
  if (label == l10n.incidentReportStatusUnderInvestigation) return 'underInvestigation';
  if (label == l10n.incidentReportStatusClose) return 'close';
  return label;
}

String? incidentReportStatusFilterLabel(AppLocalizations l10n, String? status) {
  if (status == null) return null;
  final normalized = status.replaceAll(RegExp(r'[\s_-]'), '').toLowerCase();
  return switch (normalized) {
    'pending' => l10n.incidentReportStatusPending,
    'underinvestigation' => l10n.incidentReportStatusUnderInvestigation,
    'close' || 'closed' => l10n.incidentReportStatusClose,
    _ => status,
  };
}

Future<Map<String, dynamic>?> filterIncidentReportDialog({
  required BuildContext context,
  required String? selectStatus,
  required List<String> siteList,
  required String? selectSite,
  required List<String> guardList,
  required String? selectGuard,
  String? fromDate,
  String? toDate,
  bool showSiteFilter = false,
  bool showGuardFilter = false,
}) async {
  final l10n = context.localizations;
  final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
  final now = getTimezoneCurrentDate(timezone);
  final statusOptions = [
    l10n.all,
    l10n.incidentReportStatusPending,
    l10n.incidentReportStatusUnderInvestigation,
    l10n.incidentReportStatusClose,
  ];
  final siteOptions = [l10n.all, ...siteList];
  final guardOptions = [l10n.all, ...guardList];

  String? tempStatus = incidentReportStatusFilterLabel(l10n, selectStatus);
  String? tempSite = selectSite;
  String? tempGuard = selectGuard;
  final fromDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(fromDate));
  final toDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(toDate));

  return showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.incidentReports,
            onClear: () {
              if (ctx.mounted) {
                ctx.pop({'reset': true});
              }
            },
            onApply: () {
              if (ctx.mounted) {
                ctx.pop({
                  'selectStatus': incidentReportStatusApiValue(l10n, tempStatus),
                  'selectSite': tempSite,
                  'selectGuard': tempGuard,
                  'fromDate': CommonDateFilterField.toApiDate(fromDateController.text),
                  'toDate': CommonDateFilterField.toApiDate(toDateController.text),
                });
              }
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                CommonDateRangeRow(
                  fromDateController: fromDateController,
                  toDateController: toDateController,
                  firstDate: DateTime(now.year - 2),
                  lastDate: now,
                ),
                InputFieldDecoration(
                  labelText: l10n.selectStatus,
                  child: CustomDropDown(
                    items: statusOptions,
                    value: tempStatus ?? l10n.all,
                    dropDownPadding: false,
                    onChanged: (value) => setState(() {
                      tempStatus = value == l10n.all ? null : value;
                    }),
                    hintText: '',
                  ),
                ),
                if (showSiteFilter)
                  InputFieldDecoration(
                    labelText: l10n.selectSite,
                    child: CustomDropDown(
                      dropDownPadding: false,
                      items: siteOptions,
                      value: tempSite ?? l10n.all,
                      noDataText: l10n.noSiteAvailable,
                      onChanged: (value) => setState(() {
                        tempSite = value == l10n.all ? null : value;
                      }),
                      hintText: l10n.selectSite,
                    ),
                  ),
                if (showGuardFilter)
                  InputFieldDecoration(
                    labelText: l10n.employee,
                    child: CustomDropDown(
                      dropDownPadding: false,
                      items: guardOptions,
                      value: tempGuard ?? l10n.all,
                      noDataText: l10n.noEmployeeAvailable,
                      onChanged: (value) => setState(() {
                        tempGuard = value == l10n.all ? null : value;
                      }),
                      hintText: l10n.employee,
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

class IncidentReportDetailsRouteArgs {
  const IncidentReportDetailsRouteArgs({required this.report, this.reportType});

  final IncidentReportResponseData report;
  final int? reportType;
}

class IncidentReportListItemView extends StatelessWidget {
  const IncidentReportListItemView({
    super.key,
    required this.data,
    this.onViewDetails,
    this.onEditTap,
    this.onDeleteTap,
    this.onResponseTap,
    this.onAssignTap,
    this.onHistoryTap,
    this.showEditDelete = true,
    this.showCompanyResponseAction = false,
    this.showAssignAction = false,
    this.showHistoryAction = false,
    this.showOnlyCompanyStatus = false,
    this.isSiteReportList = false,
  });

  final IncidentReportResponseData data;
  final VoidCallback? onViewDetails;
  final VoidCallback? onEditTap;
  final VoidCallback? onDeleteTap;
  final VoidCallback? onResponseTap;
  final VoidCallback? onAssignTap;
  final VoidCallback? onHistoryTap;
  final bool showEditDelete;
  final bool showCompanyResponseAction;
  final bool showAssignAction;
  final bool showHistoryAction;
  final bool showOnlyCompanyStatus;
  final bool isSiteReportList;

  Widget _buildStatusTile(BuildContext context, String? status, String label) {
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final color = actionColor(scheme, status);
    final actLbl = actionLabel(l10n, status);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
      decoration: BoxDecoration(
        color: scheme.surfaceContainerHighest.applyOpacity(0.5),
        borderRadius: BorderRadius.circular(Spacing.small),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(label, style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.6), fontSize: 11)),
          const Gap(2),
          Text(actLbl, style: textTheme.bodyMedium?.copyWith(color: color)),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isCompanyRole = userType == UserType.companyRole;
    final isSiteUser = userType == UserType.siteSupervisor || userType == UserType.siteManagement;
    final canAddEditResponse =
        !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.incidentReportAddEditResponse.key);
    final canAssignIncident =
        !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.incidentReportAssign.key);
    final assignedToThisSiteManagement =
        userType == UserType.siteManagement &&
        data.isAssignedToSiteManagement &&
        data.isAssignedToCurrentUser(userId: userData?.id, roleId: userData?.roleId);
    final showResponseActions = !(isSiteUser && isSiteReportList);
    final canRespondToAssignedIncident =
        isSiteUser ||
        !data.isAlreadyAssigned ||
        data.isAssignedToCurrentUser(userId: userData?.id, roleId: userData?.roleId);
    final canManageResponse =
        !data.isCompanyResponseClosed &&
        !(isSiteUser && data.hasCompanyTakenAction) &&
        !(isSiteUser ? data.isSiteResponseClosed : data.isCompanyResponseClosed) &&
        (canRespondToAssignedIncident || assignedToThisSiteManagement);

    final languageCode = context.select<LocalizationBloc, String>((bloc) => bloc.state.selectedLanguage.languageCode);
    final canShowCompanyResponse =
        canAddEditResponse &&
        canManageResponse &&
        (showResponseActions || assignedToThisSiteManagement) &&
        (showCompanyResponseAction || assignedToThisSiteManagement);
    final canShowAssign =
        canAssignIncident &&
        !isSiteUser &&
        !data.isAlreadyAssigned &&
        !data.isCompanyResponseClosed &&
        showAssignAction;
    final responseIsUpdate = isSiteUser ? data.hasLatestSiteResponse : data.hasLatestCompanyResponse;

    final siteStatus = data.resolvedSiteStatus;
    final companyStatus = data.resolvedCompanyStatus;
    final assignedTo = data.assignedToLabel(l10n.sitesManagement);
    final hasSiteStatus = !showOnlyCompanyStatus && data.showsSiteStatus;
    final hasCompanyStatus = companyStatus.isNotEmpty;

    return CommonCard(
      child: Column(
        children: [
          Padding(
            padding: PaddingValue.medium,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (showOnlyCompanyStatus) ...[
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(
                          data.subject ?? '-',
                          style: textTheme.titleMedium?.copyWith(color: scheme.onSurface, fontWeight: FontWeight.w600),
                        ),
                      ),
                      if (hasCompanyStatus) ...[
                        const Gap(Spacing.small),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 3),
                          decoration: BoxDecoration(
                            color: actionColor(scheme, companyStatus).applyOpacity(0.12),
                            borderRadius: BorderRadius.circular(Spacing.xSmall),
                            border: Border.all(color: actionColor(scheme, companyStatus)),
                          ),
                          child: Text(
                            actionLabel(l10n, companyStatus),
                            style: textTheme.bodySmall?.copyWith(
                              color: actionColor(scheme, companyStatus),
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ] else ...[
                  Text(
                    data.subject ?? '-',
                    style: textTheme.titleMedium?.copyWith(color: scheme.onSurface, fontWeight: FontWeight.w600),
                  ),
                  if (hasSiteStatus || hasCompanyStatus) ...[
                    const Gap(Spacing.small),
                    if (hasSiteStatus && hasCompanyStatus)
                      Row(
                        children: [
                          Expanded(child: _buildStatusTile(context, siteStatus, l10n.siteStatus)),
                          const Gap(Spacing.small),
                          Expanded(child: _buildStatusTile(context, companyStatus, l10n.companyStatus)),
                        ],
                      )
                    else if (hasSiteStatus)
                      _buildStatusTile(context, siteStatus, l10n.siteStatus)
                    else if (hasCompanyStatus)
                      _buildStatusTile(context, companyStatus, l10n.companyStatus),
                  ],
                ],
                const Gap(Spacing.small),
                Text(
                  '${l10n.incidentType}: ${incidentTypeLabel(data.incidentType, languageCode)}',
                  style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                if (isSiteUser && (data.siteId?.name ?? '').trim().isNotEmpty) ...[
                  const Gap(Spacing.xSmall),
                  Text(
                    '${l10n.site}: ${data.siteId!.name}',
                    style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
                if (assignedTo != '-') ...[
                  const Gap(Spacing.small),
                  Text(
                    '${l10n.assignedToLabel}: $assignedTo',
                    style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
                const Gap(Spacing.small),
                Text(
                  data.description ?? '-',
                  style: textTheme.bodyMedium,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                if (data.incidentDate != null) ...[
                  const Gap(Spacing.small),
                  Text(
                    '${l10n.incidentDateTime}: ${formatIncidentReportDateTime(context, data.incidentDate)}',
                    style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
                  ),
                ],
                const Gap(Spacing.small),
                Text(
                  '${l10n.createdDate}: ${formatIncidentReportDateTime(context, data.createdAt)}',
                  style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
                ),
                const Gap(Spacing.xSmall),
                Text(
                  l10n.attachmentCount(data.attachmentCount),
                  style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
                ),
              ],
            ),
          ),
          const CommonDivider(paddingSize: Spacing.none),
          if (showEditDelete)
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: onViewDetails,
                    child: Text(
                      l10n.viewDetails,
                      style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
                const CommonVerticalDivider(),
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: onEditTap,
                    child: Text(
                      l10n.editReport,
                      style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
                const CommonVerticalDivider(),
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: onDeleteTap,
                    child: Text(
                      l10n.delete,
                      style: textTheme.bodyMedium?.copyWith(color: scheme.error),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
              ],
            )
          else if (canShowCompanyResponse && canShowAssign && showHistoryAction)
            Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onViewDetails,
                        child: Text(
                          l10n.viewDetails,
                          style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ),
                    const CommonVerticalDivider(),
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onResponseTap,
                        child: Text(
                          responseIsUpdate ? l10n.updateIncidentReportResponse : l10n.addIncidentReportResponse,
                          style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ),
                  ],
                ),
                const CommonDivider(paddingSize: Spacing.none),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onAssignTap,
                        child: Text(
                          l10n.assign,
                          style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ),
                    const CommonVerticalDivider(),
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onHistoryTap,
                        child: Text(
                          l10n.viewHistory,
                          style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            )
          else
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: onViewDetails,
                    child: Text(
                      l10n.viewDetails,
                      style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
                if (canShowCompanyResponse) ...[
                  const CommonVerticalDivider(),
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onResponseTap,
                      child: Text(
                        responseIsUpdate ? l10n.updateIncidentReportResponse : l10n.addIncidentReportResponse,
                        style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
                ],
                if (canShowAssign) ...[
                  const CommonVerticalDivider(),
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onAssignTap,
                      child: Text(
                        l10n.assign,
                        style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
                ],
                if (showHistoryAction) ...[
                  const CommonVerticalDivider(),
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onHistoryTap,
                      child: Text(
                        l10n.viewHistory,
                        style: textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.center,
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
}

class IncidentReportListItemShimmer extends StatelessWidget {
  const IncidentReportListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        color: colorScheme.surfaceContainerHighest,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.3)),
      ),
      child: const Column(
        children: [
          Padding(
            padding: PaddingValue.large,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextShimmer(width: 160),
                Gap(Spacing.medium),
                TextShimmer(width: double.infinity),
                Gap(Spacing.small),
                TextShimmer(width: 120),
              ],
            ),
          ),
          CommonDivider(paddingSize: Spacing.none),
          Row(
            children: [
              Expanded(child: Center(child: TextShimmer(width: 80))),
              CommonVerticalDivider(),
              Expanded(child: Center(child: TextShimmer(width: 80))),
              CommonVerticalDivider(),
              Expanded(child: Center(child: TextShimmer(width: 80))),
            ],
          ),
        ],
      ),
    );
  }
}

class SliverIncidentReportList extends StatelessWidget {
  const SliverIncidentReportList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

Future<bool?> showIncidentReportFormDialog(BuildContext context, {IncidentReportResponseData? args}) async {
  return showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) {
      final userType = dialogContext.read<UserProfileBloc>().state.data?.userType;
      final requiresSite = userType == UserType.siteSupervisor.value;
      return BlocProvider(
        create: (context) => IncidentReportFormCubit(
          args: args,
          amazonRepository: RepositoryProvider.of(context),
          taskRepository: RepositoryProvider.of(context),
          companyRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          requiresSite: requiresSite,
        ),
        child: _IncidentReportFormDialog(args: args),
      );
    },
  );
}

class _IncidentReportFormDialog extends StatefulWidget {
  const _IncidentReportFormDialog({this.args});

  final IncidentReportResponseData? args;

  @override
  State<_IncidentReportFormDialog> createState() => _IncidentReportFormDialogState();
}

class _IncidentReportFormDialogState extends State<_IncidentReportFormDialog> {
  late final TextEditingController _subjectController;
  late final TextEditingController _descriptionController;
  late final TextEditingController _documentController;
  late final TextEditingController _incidentDateController;
  late final FocusNode _subjectFocusNode;
  late final FocusNode _descriptionFocusNode;
  late final FocusNode _documentFocusNode;
  var _incidentDateReady = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_incidentDateReady) return;
    _incidentDateReady = true;
    _incidentDateController.text = formatIncidentReportDateTime(
      context,
      context.read<IncidentReportFormCubit>().state.incidentDate,
    );
  }

  @override
  void initState() {
    super.initState();
    final args = widget.args;
    _subjectController = TextEditingController(text: args?.subject ?? '');
    _descriptionController = TextEditingController(text: args?.description ?? '');
    _documentController = TextEditingController();
    _incidentDateController = TextEditingController();
    _subjectFocusNode = FocusNode();
    _descriptionFocusNode = FocusNode();
    _documentFocusNode = FocusNode();

    if (args == null) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _fetchLocationForAddMode());
    }
  }

  Future<void> _fetchLocationForAddMode() async {
    if (!mounted) return;
    final permissionDelegate = LocationPermissionDelegate(context);
    final hasPermission = await permissionDelegate.hasPermission;
    if (!mounted) return;
    if (!hasPermission) {
      context.read<IncidentReportFormCubit>().onLocationPermissionDenied();
      return;
    }
    context.read<IncidentReportFormCubit>().fetchCurrentLocation();
  }

  @override
  void dispose() {
    _subjectController.dispose();
    _descriptionController.dispose();
    _documentController.dispose();
    _incidentDateController.dispose();
    _subjectFocusNode.dispose();
    _descriptionFocusNode.dispose();
    _documentFocusNode.dispose();
    super.dispose();
  }

  void _onStatusChanged(BuildContext context, IncidentReportFormState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(
        context: context,
        content: widget.args == null
            ? context.localizations.incidentReportAdded
            : context.localizations.incidentReportUpdatedSuccessfully,
      );
      context.pop(true);
    } else if (state.status case ProgressStatusFailed<bool>(:final error)) {
      if (error is String) {
        showErrorMessage(context: context, content: error);
      } else {
        showErrorMessage(context: context, content: error.toString());
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final isEdit = widget.args?.id != null;

    return BlocListener<IncidentReportFormCubit, IncidentReportFormState>(
      listenWhen: (prev, curr) => prev.status != curr.status,
      listener: _onStatusChanged,
      child: Dialog(
        insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxHeight: 640),
          child: Padding(
            padding: PaddingValue.medium,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        isEdit ? l10n.updateIncidentReport : l10n.addIncidentReport,
                        style: context.textTheme.titleMedium,
                      ),
                    ),
                    IconButton(onPressed: () => context.pop(), icon: const Icon(Icons.close)),
                  ],
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: SingleChildScrollView(
                    child: Column(
                      spacing: Spacing.medium,
                      children: [
                        BlocSelector<IncidentReportFormCubit, IncidentReportFormState, bool>(
                          selector: (state) => state.locationPermissionDenied,
                          builder: (context, denied) {
                            if (!denied) return const SizedBox.shrink();
                            return Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(Spacing.small),
                              decoration: BoxDecoration(
                                color: context.colorScheme.errorContainer.applyOpacity(0.35),
                                borderRadius: ShapeBorderRadius.small,
                              ),
                              child: Text(
                                l10n.incidentReportLocationWarning,
                                style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                              ),
                            );
                          },
                        ),
                        BlocSelector<IncidentReportFormCubit, IncidentReportFormState, bool>(
                          selector: (state) => state.locationLoading,
                          builder: (context, loading) {
                            if (!loading) return const SizedBox.shrink();
                            return const Row(
                              children: [
                                LoadingIndicator(size: 18),
                                Gap(Spacing.small),
                                Expanded(child: TextShimmer(width: 180)),
                              ],
                            );
                          },
                        ),
                        BlocSelector<IncidentReportFormCubit, IncidentReportFormState, String?>(
                          selector: (state) => state.address?.fullAddress,
                          builder: (context, fullAddress) {
                            if (fullAddress.isNullOrEmpty) return const SizedBox.shrink();
                            return InputFieldDecoration(
                              labelText: l10n.locationInformation,
                              child: Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(Spacing.normal),
                                decoration: BoxDecoration(
                                  borderRadius: ShapeBorderRadius.small,
                                  border: Border.all(color: context.colorScheme.outline.applyOpacity(0.3)),
                                ),
                                child: Text(fullAddress ?? '-', style: context.textTheme.bodyMedium),
                              ),
                            );
                          },
                        ),
                        InputFieldDecoration(
                          labelText: '${l10n.incidentDateTime} *',
                          child: BlocListener<IncidentReportFormCubit, IncidentReportFormState>(
                            listenWhen: (previous, current) => previous.incidentDate != current.incidentDate,
                            listener: (context, state) {
                              final formatted = formatIncidentReportDateTime(context, state.incidentDate);
                              if (_incidentDateController.text != formatted) {
                                _incidentDateController.text = formatted;
                              }
                            },
                            child: CommonTextField(
                              controller: _incidentDateController,
                              readOnly: true,
                              hintText: l10n.selectDate,
                              suffixIcon: SvgImageFromAsset(
                                SvgIcons.icnCalendar,
                                color: context.colorScheme.onSurface,
                                height: 20,
                                width: 20,
                              ),
                              onTap: () => _pickIncidentDateTime(context),
                            ),
                          ),
                        ),
                        BlocSelector<IncidentReportFormCubit, IncidentReportFormState, bool>(
                          selector: (state) => state.requiresSite,
                          builder: (context, requiresSite) {
                            if (!requiresSite) return const SizedBox.shrink();
                            return InputFieldDecoration(
                              labelText: '${l10n.site} *',
                              child:
                                  BlocSelector<
                                    IncidentReportFormCubit,
                                    IncidentReportFormState,
                                    ({List<SiteData> sites, ExtraInput siteId, bool isSitesLoading})
                                  >(
                                    selector: (state) => (
                                      sites: state.sites,
                                      siteId: state.siteId,
                                      isSitesLoading: state.isSitesLoading,
                                    ),
                                    builder: (context, value) {
                                      final errorText = value.siteId.getErrorMessage(context);
                                      return Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          CustomDropDown<SiteData>(
                                            key: ValueKey(
                                              '${value.sites.length}_${value.isSitesLoading}_${value.siteId.value}',
                                            ),
                                            items: value.sites,
                                            value: value.sites
                                                .where((site) => site.id == value.siteId.value)
                                                .firstOrNull,
                                            hintText: l10n.selectSite,
                                            canPick: !value.isSitesLoading,
                                            dropDownPadding: false,
                                            noDataText: l10n.noDataFound,
                                            itemModel: (site) => site?.name ?? '',
                                            onChanged: value.isSitesLoading
                                                ? (_) {}
                                                : (site) => context.read<IncidentReportFormCubit>().onSiteChanged(site),
                                          ),
                                          if (errorText != null) ...[
                                            const Gap(Spacing.xSmall),
                                            Text(
                                              errorText,
                                              style: context.textTheme.bodySmall?.copyWith(
                                                color: context.colorScheme.error,
                                              ),
                                            ),
                                          ],
                                        ],
                                      );
                                    },
                                  ),
                            );
                          },
                        ),
                        InputFieldDecoration(
                          labelText: '${l10n.incidentType} *',
                          child:
                              BlocSelector<
                                IncidentReportFormCubit,
                                IncidentReportFormState,
                                ({
                                  ExtraInput incidentTypeId,
                                  List<IncidentTypeModel> incidentTypes,
                                  bool isIncidentTypesLoading,
                                  bool incidentTypesLoadFailed,
                                })
                              >(
                                selector: (state) => (
                                  incidentTypeId: state.incidentTypeId,
                                  incidentTypes: state.incidentTypes,
                                  isIncidentTypesLoading: state.isIncidentTypesLoading,
                                  incidentTypesLoadFailed: state.incidentTypesLoadFailed,
                                ),
                                builder: (context, value) {
                                  final languageCode = context.select<LocalizationBloc, String>(
                                    (bloc) => bloc.state.selectedLanguage.languageCode,
                                  );
                                  final selected = value.incidentTypes
                                      .where((type) => type.id == value.incidentTypeId.value)
                                      .firstOrNull;
                                  return CustomDropDown<IncidentTypeModel>(
                                    key: ValueKey(
                                      '${value.incidentTypes.length}_${value.isIncidentTypesLoading}_${value.incidentTypeId.value}_$languageCode',
                                    ),
                                    items: value.incidentTypes,
                                    value: selected,
                                    hintText: l10n.selectIncidentType,
                                    canPick: !value.isIncidentTypesLoading,
                                    dropDownPadding: false,
                                    noDataText: value.incidentTypesLoadFailed
                                        ? l10n.noDataFound
                                        : l10n.noIncidentTypesAvailable,
                                    itemModel: (type) => type?.localizedName(languageCode) ?? '',
                                    onChanged: value.isIncidentTypesLoading
                                        ? (_) {}
                                        : (type) => context.read<IncidentReportFormCubit>().onIncidentTypeChanged(type),
                                  );
                                },
                              ),
                        ),
                        InputFieldDecoration(
                          labelText: '${l10n.subject} *',
                          child: BlocSelector<IncidentReportFormCubit, IncidentReportFormState, ExtraInput>(
                            selector: (state) => state.subject,
                            builder: (context, subject) {
                              return CommonTextField(
                                controller: _subjectController,
                                focusNode: _subjectFocusNode,
                                hintText: l10n.pleaseEnterTitle,
                                onChanged: context.read<IncidentReportFormCubit>().onSubjectChanged,
                                onEditingComplete: () => _descriptionFocusNode.requestFocus(),
                                errorText: subject.getErrorMessage(context),
                                textCapitalization: TextCapitalization.sentences,
                              );
                            },
                          ),
                        ),
                        InputFieldDecoration(
                          labelText: '${l10n.description} *',
                          child: BlocSelector<IncidentReportFormCubit, IncidentReportFormState, ExtraInput>(
                            selector: (state) => state.description,
                            builder: (context, description) {
                              return CommonTextField(
                                controller: _descriptionController,
                                focusNode: _descriptionFocusNode,
                                maxLines: 5,
                                maxLength: 500,
                                inputFormatters: [LengthLimitingTextInputFormatter(500)],
                                hintText: l10n.pleaseEnterDescription,
                                onChanged: context.read<IncidentReportFormCubit>().onDescriptionChanged,
                                errorText: description.getErrorMessage(context),
                              );
                            },
                          ),
                        ),
                        BlocSelector<IncidentReportFormCubit, IncidentReportFormState, List<dynamic>>(
                          selector: (state) => state.selectImageList,
                          builder: (context, filePathList) {
                            return InputFieldDecoration(
                              labelText: l10n.uploadDocuments,
                              child: filePathList.isNotEmpty
                                  ? BuildFileGrid(
                                      onDocumentTap: (filePath) =>
                                          context.push('${context.currentPath}/document-view', extra: filePath),
                                      onRemoveFile: (index) =>
                                          context.read<IncidentReportFormCubit>().removeFile(index),
                                      selectImageList: filePathList,
                                      onAddMoreDocuments: () => _pickDocuments(context, filePathList),
                                    )
                                  : CommonTextField(
                                      controller: _documentController,
                                      focusNode: _documentFocusNode,
                                      readOnly: true,
                                      hintText: l10n.uploadDocuments,
                                      suffixIcon: SvgImageFromAsset(
                                        SvgIcons.icnUploadImage,
                                        color: context.colorScheme.onSurface,
                                        height: 20,
                                        width: 20,
                                      ),
                                      onTap: () => _pickDocuments(context, filePathList),
                                    ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                BlocSelector<IncidentReportFormCubit, IncidentReportFormState, bool>(
                  selector: (state) => state.isValid,
                  builder: (context, isValid) {
                    return SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        style: ElevatedButtonPrimaryStyle(context),
                        onPressed: !isValid
                            ? null
                            : () {
                                context.hideKeyboard();
                                context.read<IncidentReportFormCubit>().submit();
                              },
                        child: Text(isEdit ? l10n.update : l10n.create),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _pickIncidentDateTime(BuildContext context) async {
    final cubit = context.read<IncidentReportFormCubit>();
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final current = cubit.state.incidentDate.toCompanyTimeZone(timezone);
    final now = getTimezoneCurrentDate(timezone);
    final lastDate = DateTime(now.year, now.month, now.day);
    final initialDate = DateTime(current.year, current.month, current.day);
    final pickedDate = await showDatePicker(
      context: context,
      initialDate: initialDate.isAfter(lastDate) ? lastDate : initialDate,
      firstDate: DateTime(now.year - 5),
      lastDate: lastDate,
    );
    if (pickedDate == null || !context.mounted) return;
    final pickedTime = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(current));
    if (pickedTime == null || !context.mounted) return;
    cubit.onIncidentDateChanged(date: pickedDate, time: pickedTime, timeZone: timezone);
  }

  Future<void> _pickDocuments(BuildContext context, List<dynamic> filePathList) {
    return onPickDocuments(
      context,
      currentFileCount: filePathList.length,
      maxFilesCount: _maxIncidentReportFiles,
      onFilesPicked: (files) => context.read<IncidentReportFormCubit>().addToFiles(files),
    );
  }
}

Future<bool?> showCompanyIncidentResponseDialog(
  BuildContext context, {
  required IncidentReportResponseData report,
}) async {
  return showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) {
      return BlocProvider(
        create: (context) => CompanyIncidentResponseFormCubit(
          report: report,
          amazonRepository: RepositoryProvider.of(context),
          taskRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
        ),
        child: _CompanyIncidentResponseDialog(report: report),
      );
    },
  );
}

class _CompanyIncidentResponseDialog extends StatefulWidget {
  const _CompanyIncidentResponseDialog({required this.report});

  final IncidentReportResponseData report;

  @override
  State<_CompanyIncidentResponseDialog> createState() => _CompanyIncidentResponseDialogState();
}

class _CompanyIncidentResponseDialogState extends State<_CompanyIncidentResponseDialog> {
  late final TextEditingController _responseController;
  late final TextEditingController _documentController;
  late final FocusNode _responseFocusNode;
  late final FocusNode _documentFocusNode;

  @override
  void initState() {
    super.initState();
    final latestResponse = widget.report.visibleCompanyResponses.isNotEmpty
        ? widget.report.visibleCompanyResponses.first
        : null;
    _responseController = TextEditingController(text: latestResponse?.response ?? '');
    _documentController = TextEditingController();
    _responseFocusNode = FocusNode();
    _documentFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _responseController.dispose();
    _documentController.dispose();
    _responseFocusNode.dispose();
    _documentFocusNode.dispose();
    super.dispose();
  }

  void _onStatusChanged(BuildContext context, CompanyIncidentResponseFormState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      final l10n = context.localizations;
      final cubit = context.read<CompanyIncidentResponseFormCubit>();
      final userData = context.read<UserProfileBloc>().state.data;
      final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
      final isSiteUser = userType == UserType.siteSupervisor || userType == UserType.siteManagement;
      final isCompany = userType == UserType.company || userType == UserType.companyRole;

      showSuccessMessage(
        context: context,
        content: (isCompany && cubit.isCompanyEditMode) || (isSiteUser && cubit.isSiteEditMode)
            ? l10n.incidentReportResponseUpdatedSuccessfully
            : l10n.incidentReportResponseAddedSuccessfully,
      );
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<CompanyIncidentResponseFormCubit>();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSiteUser = userType == UserType.siteSupervisor || userType == UserType.siteManagement;
    final isCompany = userType == UserType.company || userType == UserType.companyRole;

    final isCompanyEdit = cubit.isCompanyEditMode;
    final isSiteEdit = cubit.isSiteEditMode;
    final actionOptions = companyIncidentActionLabels(
      l10n,
      isEdit: isCompany
          ? isCompanyEdit
          : isSiteUser
          ? isSiteEdit
          : false,
    );
    final selectedActionLabel = companyIncidentActionDisplayLabel(l10n, cubit.state.action.value);

    return BlocListener<CompanyIncidentResponseFormCubit, CompanyIncidentResponseFormState>(
      listenWhen: (prev, curr) => prev.status != curr.status,
      listener: _onStatusChanged,
      child: Dialog(
        insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxHeight: 640),
          child: Padding(
            padding: PaddingValue.medium,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    Expanded(child: Text(l10n.incidentReportResponseDetails, style: context.textTheme.titleMedium)),
                    IconButton(onPressed: () => context.pop(), icon: const Icon(Icons.close)),
                  ],
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: SingleChildScrollView(
                    child: Column(
                      spacing: Spacing.medium,
                      children: [
                        InputFieldDecoration(
                          labelText: '${l10n.actionStatus.split('/').first} *',
                          child: CustomDropDown(
                            items: actionOptions,
                            value: actionOptions.contains(selectedActionLabel)
                                ? selectedActionLabel
                                : actionOptions.first,
                            dropDownPadding: false,
                            onChanged: (value) {
                              if (value == null) return;
                              context.read<CompanyIncidentResponseFormCubit>().onActionChanged(
                                companyIncidentActionApiValue(l10n, value),
                              );
                            },
                            hintText: '',
                          ),
                        ),
                        BlocSelector<CompanyIncidentResponseFormCubit, CompanyIncidentResponseFormState, ExtraInput>(
                          selector: (state) => state.response,
                          builder: (context, response) {
                            return InputFieldDecoration(
                              labelText: '${l10n.responseLabel} *',
                              child: CommonTextField(
                                controller: _responseController,
                                focusNode: _responseFocusNode,
                                maxLines: 5,
                                maxLength: 500,
                                inputFormatters: [LengthLimitingTextInputFormatter(500)],
                                hintText: l10n.pleaseEnterDescription,
                                onChanged: context.read<CompanyIncidentResponseFormCubit>().onResponseChanged,
                                errorText: response.getErrorMessage(context),
                              ),
                            );
                          },
                        ),
                        BlocSelector<CompanyIncidentResponseFormCubit, CompanyIncidentResponseFormState, List<dynamic>>(
                          selector: (state) => state.selectImageList,
                          builder: (context, filePathList) {
                            return InputFieldDecoration(
                              labelText: l10n.documents,
                              child: filePathList.isNotEmpty
                                  ? BuildFileGrid(
                                      onDocumentTap: (filePath) =>
                                          context.push('${context.currentPath}/document-view', extra: filePath),
                                      onRemoveFile: (index) =>
                                          context.read<CompanyIncidentResponseFormCubit>().removeFile(index),
                                      selectImageList: filePathList,
                                      onAddMoreDocuments: () => _pickDocuments(context, filePathList),
                                    )
                                  : CommonTextField(
                                      controller: _documentController,
                                      focusNode: _documentFocusNode,
                                      readOnly: true,
                                      hintText: l10n.uploadDocuments,
                                      suffixIcon: SvgImageFromAsset(
                                        SvgIcons.icnUploadImage,
                                        color: context.colorScheme.onSurface,
                                        height: 20,
                                        width: 20,
                                      ),
                                      onTap: () => _pickDocuments(context, filePathList),
                                    ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                BlocSelector<CompanyIncidentResponseFormCubit, CompanyIncidentResponseFormState, bool>(
                  selector: (state) => state.isValid,
                  builder: (context, isValid) {
                    return SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        style: ElevatedButtonPrimaryStyle(context),
                        onPressed: !isValid
                            ? null
                            : () {
                                context.hideKeyboard();
                                context.read<CompanyIncidentResponseFormCubit>().submit(userType: userType);
                              },
                        child: Text(
                          (isCompany
                                  ? isCompanyEdit
                                  : isSiteUser
                                  ? isSiteEdit
                                  : false)
                              ? l10n.updateIncidentReportResponse
                              : l10n.addIncidentReportResponse,
                        ),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _pickDocuments(BuildContext context, List<dynamic> filePathList) {
    return onPickDocuments(
      context,
      currentFileCount: filePathList.length,
      maxFilesCount: _maxIncidentReportFiles,
      onFilesPicked: (files) => context.read<CompanyIncidentResponseFormCubit>().addToFiles(files),
    );
  }
}

Future<void> onDeleteIncidentReport(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Assign Incident Report Dialog
// ─────────────────────────────────────────────────────────────────────────────

Future<bool?> showAssignIncidentReportDialog(BuildContext context, {required IncidentReportResponseData report}) async {
  return showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) {
      return BlocProvider(
        create: (context) => IncidentReportAssignCubit(
          taskRepository: RepositoryProvider.of(context),
          companyRepository: RepositoryProvider.of(context),
          report: report,
        )..loadRoles(),
        child: _AssignIncidentReportDialog(report: report),
      );
    },
  );
}

class _AssignIncidentReportDialog extends StatefulWidget {
  const _AssignIncidentReportDialog({required this.report});

  final IncidentReportResponseData report;

  @override
  State<_AssignIncidentReportDialog> createState() => _AssignIncidentReportDialogState();
}

class _AssignIncidentReportDialogState extends State<_AssignIncidentReportDialog> {
  late final TextEditingController _notesController;

  @override
  void initState() {
    super.initState();
    _notesController = TextEditingController();
  }

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  void _onStatusChanged(BuildContext context, IncidentReportAssignState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: context.localizations.assignIncidentReportSuccess);
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;

    return BlocListener<IncidentReportAssignCubit, IncidentReportAssignState>(
      listenWhen: (prev, curr) => prev.status != curr.status,
      listener: _onStatusChanged,
      child: Dialog(
        insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxHeight: 600),
          child: Padding(
            padding: PaddingValue.medium,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Header
                Row(
                  children: [
                    Expanded(child: Text(l10n.assignIncidentReport, style: textTheme.titleMedium)),
                    IconButton(onPressed: () => context.pop(), icon: const Icon(Icons.close)),
                  ],
                ),
                const Gap(Spacing.xSmall),
                BlocBuilder<IncidentReportAssignCubit, IncidentReportAssignState>(
                  buildWhen: (previous, current) => previous.isSiteAssignment != current.isSiteAssignment,
                  builder: (context, state) {
                    return Text(
                      state.isSiteAssignment ? l10n.incidentAssignSiteHint : l10n.incidentAssignTypeHint,
                      style: textTheme.bodySmall?.copyWith(color: scheme.onSurface.applyOpacity(0.7)),
                    );
                  },
                ),
                const Gap(Spacing.medium),
                Expanded(
                  child: SingleChildScrollView(
                    child: Column(
                      spacing: Spacing.medium,
                      children: [
                        BlocBuilder<IncidentReportAssignCubit, IncidentReportAssignState>(
                          buildWhen: (previous, current) => previous.assignType != current.assignType,
                          builder: (context, state) {
                            final cubit = context.read<IncidentReportAssignCubit>();
                            return InputFieldDecoration(
                              labelText: '${l10n.assignmentType} *',
                              child: CustomDropDown<String>(
                                items: [l10n.companyRole, l10n.sitesManagement],
                                value: state.isSiteAssignment ? l10n.sitesManagement : l10n.companyRole,
                                dropDownPadding: false,
                                hintText: l10n.assignmentType,
                                onChanged: (value) {
                                  if (value == l10n.sitesManagement) {
                                    cubit.setAssignType(UserType.siteManagement.value);
                                  } else if (value == l10n.companyRole) {
                                    cubit.setAssignType(UserType.companyRole.value);
                                  }
                                },
                              ),
                            );
                          },
                        ),
                        BlocBuilder<IncidentReportAssignCubit, IncidentReportAssignState>(
                          buildWhen: (previous, current) =>
                              previous.isSiteAssignment != current.isSiteAssignment ||
                              previous.sites != current.sites ||
                              previous.selectedSiteId != current.selectedSiteId ||
                              previous.sitesLoading != current.sitesLoading ||
                              previous.roles != current.roles ||
                              previous.selectedRole != current.selectedRole ||
                              previous.rolesLoading != current.rolesLoading ||
                              previous.users != current.users ||
                              previous.selectedUserIds != current.selectedUserIds ||
                              previous.usersLoading != current.usersLoading,
                          builder: (context, state) {
                            final cubit = context.read<IncidentReportAssignCubit>();
                            if (state.isSiteAssignment) {
                              return InputFieldDecoration(
                                labelText: '${l10n.selectSiteManagement} *',
                                child: cubit.hasKnownSite
                                    ? Container(
                                        width: double.infinity,
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: Spacing.medium,
                                          vertical: Spacing.small,
                                        ),
                                        decoration: BoxDecoration(
                                          color: scheme.surfaceContainerHighest.applyOpacity(0.5),
                                          borderRadius: BorderRadius.circular(Spacing.small),
                                          border: Border.all(color: scheme.outlineVariant),
                                        ),
                                        child: Text(
                                          cubit.knownSiteName.isNotEmpty ? cubit.knownSiteName : cubit.knownSiteId,
                                          style: textTheme.bodyMedium,
                                        ),
                                      )
                                    : state.sitesLoading
                                    ? const Center(child: LoadingIndicator(size: 20))
                                    : state.sites.isEmpty
                                    ? Text(
                                        l10n.pleaseSelectSiteManagement,
                                        style: textTheme.bodySmall?.copyWith(color: scheme.error),
                                      )
                                    : CustomDropDown<SiteData>(
                                        items: state.sites,
                                        value: state.sites.where((site) => site.id == state.selectedSiteId).firstOrNull,
                                        dropDownPadding: false,
                                        hintText: l10n.selectSiteManagement,
                                        itemModel: (site) =>
                                            site?.name?.trim().isNotEmpty == true ? site!.name! : (site?.id ?? ''),
                                        onChanged: cubit.onSiteSelected,
                                      ),
                              );
                            }
                            return Column(
                              spacing: Spacing.medium,
                              children: [
                                InputFieldDecoration(
                                  labelText: '${l10n.assignToRole} *',
                                  child: state.rolesLoading
                                      ? const Center(child: LoadingIndicator(size: 20))
                                      : CustomDropDown<SupportRoleModel>(
                                          items: state.roles,
                                          value: state.selectedRole,
                                          dropDownPadding: false,
                                          hintText: l10n.selectRole,
                                          itemModel: (role) {
                                            if (role == null) return '';
                                            final name = role.roleName ?? '';
                                            if (!role.hasIncidentPermission) {
                                              return '$name (No incident report permission)';
                                            }
                                            return name;
                                          },
                                          onChanged: cubit.onRoleSelected,
                                        ),
                                ),
                                if (state.selectedRole != null)
                                  state.usersLoading
                                      ? const Center(child: LoadingIndicator(size: 20))
                                      : state.users.isEmpty
                                      ? Text(
                                          l10n.noEmployeeAvailable,
                                          style: textTheme.bodySmall?.copyWith(
                                            color: scheme.onSurface.applyOpacity(0.6),
                                          ),
                                        )
                                      : InputFieldDecoration(
                                          labelText: l10n.assignToUsers,
                                          child: Column(
                                            children: state.users.map((user) {
                                              final isSelected = state.selectedUserIds.contains(user.id);
                                              return CheckboxListTile(
                                                dense: true,
                                                contentPadding: EdgeInsets.zero,
                                                value: isSelected,
                                                activeColor: scheme.primary,
                                                checkColor: scheme.onPrimary,
                                                title: Text(
                                                  user.name ?? '',
                                                  style: textTheme.bodyMedium?.copyWith(
                                                    color: scheme.onSurface,
                                                    fontWeight: FontWeight.w600,
                                                  ),
                                                ),
                                                subtitle: (user.email ?? '').isNotEmpty
                                                    ? Text(
                                                        user.email!,
                                                        style: textTheme.bodySmall?.copyWith(
                                                          color: scheme.onPrimaryContainer,
                                                        ),
                                                      )
                                                    : null,
                                                onChanged: (_) => cubit.toggleUser(user.id ?? ''),
                                              );
                                            }).toList(),
                                          ),
                                        ),
                              ],
                            );
                          },
                        ),
                        // Notes
                        InputFieldDecoration(
                          labelText: l10n.assignmentNotes,
                          child: CommonTextField(
                            controller: _notesController,
                            maxLines: 3,
                            hintText: l10n.assignmentNotes,
                            onChanged: context.read<IncidentReportAssignCubit>().onNotesChanged,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const Gap(Spacing.small),
                // Buttons
                Row(
                  spacing: Spacing.small,
                  children: [
                    Flexible(
                      child: ElevatedButton(
                        onPressed: () => context.pop(),
                        style: ElevatedButtonSecondaryStyle(context),
                        child: Text(l10n.cancel),
                      ),
                    ),
                    Flexible(
                      child: BlocBuilder<IncidentReportAssignCubit, IncidentReportAssignState>(
                        buildWhen: (previous, current) =>
                            previous.canSubmit(hasKnownSite: false) != current.canSubmit(hasKnownSite: false) ||
                            previous.submitting != current.submitting ||
                            previous.selectedUserIds != current.selectedUserIds ||
                            previous.selectedRole != current.selectedRole ||
                            previous.assignType != current.assignType ||
                            previous.selectedSiteId != current.selectedSiteId ||
                            previous.sitesLoading != current.sitesLoading,
                        builder: (context, state) {
                          final cubit = context.read<IncidentReportAssignCubit>();
                          return ElevatedButton(
                            onPressed: state.canSubmit(hasKnownSite: cubit.hasKnownSite) ? cubit.submit : null,
                            style: ElevatedButtonPrimaryStyle(context),
                            child: state.submitting ? const LoadingIndicator(size: 18) : Text(l10n.assign),
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Assignment History Dialog
// ─────────────────────────────────────────────────────────────────────────────

Future<void> showIncidentAssignmentHistoryDialog(
  BuildContext context, {
  required IncidentReportResponseData report,
}) async {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) {
      return BlocProvider(
        create: (context) => IncidentReportAssignCubit(
          taskRepository: RepositoryProvider.of(context),
          companyRepository: RepositoryProvider.of(context),
          report: report,
        )..loadHistory(),
        child: _IncidentAssignmentHistoryDialog(report: report),
      );
    },
  );
}

class _IncidentAssignmentHistoryDialog extends StatelessWidget {
  const _IncidentAssignmentHistoryDialog({required this.report});

  final IncidentReportResponseData report;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final scheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 560),
        child: Padding(
          padding: PaddingValue.medium,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(child: Text(l10n.incidentAssignmentHistory, style: textTheme.titleMedium)),
                  IconButton(onPressed: () => context.pop(), icon: const Icon(Icons.close)),
                ],
              ),
              const Gap(Spacing.small),
              Expanded(
                child: BlocBuilder<IncidentReportAssignCubit, IncidentReportAssignState>(
                  buildWhen: (p, c) => p.history != c.history || p.historyLoading != c.historyLoading,
                  builder: (context, state) {
                    if (state.historyLoading) {
                      return const Center(child: LoadingIndicator());
                    }
                    if (state.history.isEmpty) {
                      return Center(
                        child: Text(
                          l10n.noAssignmentHistoryFound,
                          style: textTheme.bodyMedium?.copyWith(color: scheme.onSurface.applyOpacity(0.6)),
                          textAlign: TextAlign.center,
                        ),
                      );
                    }
                    return ListView.separated(
                      itemCount: state.history.length,
                      separatorBuilder: (_, _) => const Gap(Spacing.medium),
                      itemBuilder: (context, index) {
                        final item = state.history[index];
                        final assignedNames =
                            item.assignedTo?.where((u) => (u.name ?? '').isNotEmpty).map((u) => u.name!).join(', ') ??
                            '';
                        final rawAction = item.action?.trim() ?? '';
                        final actionText = rawAction.isEmpty ? null : rawAction.toUpperCase();

                        return Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(Spacing.medium),
                          decoration: BoxDecoration(
                            color: scheme.surfaceContainerHighest.applyOpacity(0.5),
                            borderRadius: ShapeBorderRadius.medium,
                            border: Border.all(color: scheme.outlineVariant),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            spacing: Spacing.xSmall,
                            children: [
                              if ((item.roleCode ?? '').isNotEmpty) ...[
                                Text(
                                  item.roleCode!,
                                  style: textTheme.titleSmall?.copyWith(
                                    fontWeight: FontWeight.bold,
                                    color: scheme.primary,
                                  ),
                                ),
                                const Gap(2),
                              ],
                              if ((item.assignedBy?.name ?? '').isNotEmpty)
                                _HistoryRow(
                                  label: l10n.assignedBy,
                                  value: item.assignedBy!.name!,
                                  textTheme: textTheme,
                                  scheme: scheme,
                                ),
                              if (assignedNames.isNotEmpty)
                                _HistoryRow(
                                  label: l10n.assignedToLabel,
                                  value: assignedNames,
                                  textTheme: textTheme,
                                  scheme: scheme,
                                ),
                              if (actionText != null)
                                _HistoryRow(
                                  label: 'Action',
                                  value: actionText,
                                  textTheme: textTheme,
                                  scheme: scheme,
                                  isBadge: true,
                                ),
                              if ((item.assignmentNotes ?? '').isNotEmpty)
                                _HistoryRow(
                                  label: l10n.assignmentNotes,
                                  value: item.assignmentNotes!,
                                  textTheme: textTheme,
                                  scheme: scheme,
                                ),
                              if (item.createdAt != null)
                                _HistoryRow(
                                  label: l10n.assignedAt,
                                  value: formatIncidentReportDateTime(context, item.createdAt),
                                  textTheme: textTheme,
                                  scheme: scheme,
                                ),
                            ],
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HistoryRow extends StatelessWidget {
  const _HistoryRow({
    required this.label,
    required this.value,
    required this.textTheme,
    required this.scheme,
    this.isBadge = false,
  });

  final String label;
  final String value;
  final TextTheme textTheme;
  final ColorScheme scheme;
  final bool isBadge;

  @override
  Widget build(BuildContext context) {
    // Strip any trailing colon from the label to avoid double-colon formatting.
    final cleanLabel = label.trimRight().replaceAll(RegExp(r':+$'), '');

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 120,
          child: Text(
            '$cleanLabel:',
            style: textTheme.bodySmall?.copyWith(
              color: scheme.onSurface.applyOpacity(0.6),
              fontWeight: FontWeight.w500,
            ),
          ),
        ),
        Expanded(
          child: isBadge
              ? Align(
                  alignment: Alignment.centerLeft,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: scheme.primary.applyOpacity(0.12),
                      borderRadius: BorderRadius.circular(4),
                      border: Border.all(color: scheme.primary.applyOpacity(0.4)),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                      child: Text(
                        value,
                        style: textTheme.labelSmall?.copyWith(
                          color: scheme.primary,
                          fontWeight: FontWeight.bold,
                          fontSize: 10,
                        ),
                      ),
                    ),
                  ),
                )
              : Text(
                  value,
                  style: textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600, color: scheme.onSurface),
                ),
        ),
      ],
    );
  }
}
