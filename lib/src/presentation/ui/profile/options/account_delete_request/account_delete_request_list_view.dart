import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/account_delete_request_model.dart';
import 'package:security_saas/src/data/repository/account_delete_request_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/account_delete_request/logic/account_delete_request_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/account_delete_request/logic/account_delete_request_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_list_item.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AccountDeleteRequestListArgs {
  const AccountDeleteRequestListArgs({required this.requesterUserType});

  final int requesterUserType;
}

class AccountDeleteRequestListScreen extends StatelessWidget {
  const AccountDeleteRequestListScreen({super.key, this.embedded = false, this.requesterUserType});

  final bool embedded;
  final int? requesterUserType;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AccountDeleteRequestListBloc(
        repository: RepositoryProvider.of<AccountDeleteRequestRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        requesterUserType: requesterUserType,
      ),
      child: AccountDeleteRequestListView(embedded: embedded, requesterUserType: requesterUserType),
    );
  }
}

class AccountDeleteRequestListView extends StatefulWidget {
  const AccountDeleteRequestListView({super.key, this.embedded = false, this.requesterUserType});

  final bool embedded;
  final int? requesterUserType;

  static String screenTitle(AppLocalizations l10n, int? requesterUserType) {
    final role = switch (requesterUserType) {
      final type when type == UserType.guard.value => l10n.employee,
      final type when type == UserType.siteManagement.value => l10n.sitesManagement,
      final type when type == UserType.siteSupervisor.value => l10n.siteSupervisor,
      final type when type == UserType.companyRole.value => l10n.companyRole,
      _ => null,
    };
    if (role == null) return l10n.accountDeleteRequest;
    return '$role — ${l10n.accountDeleteRequest}';
  }

  static bool canCompanyAct(AccountDeleteRequestModel item, BuildContext context) {
    final userData = context.read<UserProfileBloc>().state.data;
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final requesterType = item.requesterUserType ?? UserType.guard.value;
    final companyCanAct = item.companyStatus == AccountDeleteRequestStatus.pending.value;
    final companyRoleCanAct =
        requesterType == UserType.guard.value ||
        requesterType == UserType.siteManagement.value ||
        requesterType == UserType.siteSupervisor.value;

    return (userType == UserType.company && companyCanAct) ||
        (userType == UserType.companyRole && companyCanAct && companyRoleCanAct) ||
        (userType == UserType.siteSupervisor &&
            item.siteStatus == AccountDeleteRequestStatus.pending.value &&
            requesterType == UserType.guard.value);
  }

  static int resolvedRequesterType(AccountDeleteRequestModel item, {int? requesterUserType}) {
    return requesterUserType ?? item.requesterUserType ?? UserType.guard.value;
  }

  static bool showsSiteStatus(AccountDeleteRequestModel item, {int? requesterUserType}) {
    return resolvedRequesterType(item, requesterUserType: requesterUserType) == UserType.guard.value;
  }

  static bool showsSiteDetails(AccountDeleteRequestModel item, {int? requesterUserType}) {
    return resolvedRequesterType(item, requesterUserType: requesterUserType) != UserType.siteSupervisor.value;
  }

  static bool shouldShowReasons(AccountDeleteRequestModel item) => item.hasAnyReason;

  static List<({String label, String value})> reasonEntries(AccountDeleteRequestModel item, AppLocalizations l10n) {
    return [
      if (item.trimmedAccountDeleteReason case final reason?) (label: l10n.accountDeleteReason, value: reason),
      if (item.trimmedSiteRejectReason case final reason?) (label: l10n.siteRejectReason, value: reason),
      if (item.trimmedCompanyRejectReason case final reason?) (label: l10n.companyRejectReason, value: reason),
    ];
  }

  @override
  State<AccountDeleteRequestListView> createState() => _AccountDeleteRequestListViewState();
}

class _AccountDeleteRequestListViewState extends State<AccountDeleteRequestListView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _onView(BuildContext context, AccountDeleteRequestModel item) async {
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final requestedOn = item.createdAt == null
        ? '—'
        : (item.createdAt ?? DateTime.now()).convertUtcToZone(timezone, 'dd/MM/yyyy HH:mm');
    final reasons = AccountDeleteRequestListView.reasonEntries(item, l10n);
    final showSiteDetails = AccountDeleteRequestListView.showsSiteDetails(
      item,
      requesterUserType: widget.requesterUserType,
    );

    await showDialog<void>(
      context: context,
      builder: (ctx) {
        return CustomAlertDialog(
          title: l10n.accountDeleteRequestDetails,
          descriptionWidget: SingleChildScrollView(
            child: Padding(
              padding: const EdgeInsets.only(top: Spacing.small),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: Spacing.medium,
                children: [
                  const CommonDivider(paddingSize: Spacing.xSmall),
                  _DetailRow(label: l10n.employeeNameTitle, value: item.name ?? '—'),
                  if (showSiteDetails) _DetailRow(label: l10n.site, value: item.siteName ?? '—'),
                  _DetailRow(label: l10n.requestedOn, value: requestedOn),
                  _AccountDeleteRequestStatusTilesRow(
                    siteStatus: item.siteStatus,
                    companyStatus: item.companyStatus,
                    showSiteStatus: AccountDeleteRequestListView.showsSiteStatus(
                      item,
                      requesterUserType: widget.requesterUserType,
                    ),
                  ),
                  if (reasons.isNotEmpty) _AccountDeleteRequestReasonsSection(entries: reasons),
                ],
              ),
            ),
          ),
          action: ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(),
            style: ElevatedButtonPrimaryStyle(ctx),
            child: Text(l10n.close),
          ),
        );
      },
    );
  }

  Future<void> _onApprove(BuildContext context, AccountDeleteRequestModel item) async {
    final l10n = context.localizations;
    final bloc = context.read<AccountDeleteRequestListBloc>();

    await showDialog<void>(
      context: context,
      builder: (ctx) {
        return CustomAlertDialog(
          icon: LottieBuilder.asset(LottieFiles.success, fit: BoxFit.cover, height: 120),
          title: l10n.approveRequestTitle,
          description: l10n.accountDeleteRequestApproveDescription,
          action: Row(
            spacing: Spacing.small,
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    side: BorderSide(color: ctx.colorScheme.onPrimaryContainer),
                    shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
                  ),
                  child: Text(l10n.cancel, style: ctx.textTheme.labelLarge?.copyWith(color: ctx.colorScheme.onSurface)),
                ),
              ),
              Expanded(
                child: ElevatedButton(
                  onPressed: () async {
                    Navigator.of(ctx).pop();
                    final success = await bloc.approveRequest(item.id ?? '');
                    if (success && context.mounted) {
                      showSuccessMessage(context: context, content: l10n.accountDeleteRequestApprovedSuccess);
                      context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                    }
                  },
                  style: ElevatedButtonPrimaryStyle(ctx, buttonColor: AppColors.green),
                  child: Text(l10n.approve),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<void> _onReject(BuildContext context, AccountDeleteRequestModel item) async {
    final l10n = context.localizations;
    final bloc = context.read<AccountDeleteRequestListBloc>();

    final rejectReason = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => const _RejectAccountDeleteRequestSheet(),
    );

    if (rejectReason == null || rejectReason.isEmpty || !context.mounted) return;

    final success = await bloc.rejectRequest(requestId: item.id ?? '', rejectReason: rejectReason);
    if (success && context.mounted) {
      showSuccessMessage(context: context, content: l10n.accountDeleteRequestRejectedSuccess);
      context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
    }
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<AccountDeleteRequestListBloc>();
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.accountDeleteRequestList.key);
    final canApproveReject =
        (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.accountDeleteRequestApproveReject.key));
    final title = AccountDeleteRequestListView.screenTitle(l10n, widget.requesterUserType);

    if (!canView) {
      return Scaffold(
        appBar: widget.embedded ? null : CustomAppBar(title: title),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: widget.embedded ? null : CustomAppBar(title: title),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
              child: SearchTextField(
                controller: _searchController,
                onChanged: (value) => bloc.add(SearchAccountDeleteRequests(value)),
              ),
            ),
            Expanded(
              child: BlocBuilder<AccountDeleteRequestListBloc, PaginationListState<AccountDeleteRequestModel>>(
                builder: (context, state) {
                  final loading = state.loading;
                  final list = state.data;

            return RefreshIndicator(
              displacement: mediaQueryPadding.top + Spacing.small,
              onRefresh: () {
                bloc.add(const RefreshPaginationList());
                return Future.value();
              },
              child: LoadMoreListener(
                onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                child: CustomScrollView(
                  slivers: [
                    if (loading && list.isEmpty)
                      SliverList(
                        delegate: SliverChildBuilderDelegate(
                          (context, index) => const Padding(
                            padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
                            child: AttendanceApprovalListItemShimmer(),
                          ),
                          childCount: 5,
                        ),
                      )
                    else if (!loading && list.isEmpty)
                      SliverFillRemaining(
                        child: Center(
                          child: EmptyDataView(
                            icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                            title: l10n.noAccountDeletionRequestsFound,
                          ),
                        ),
                      )
                    else ...[
                      const SliverGap(Spacing.normal),
                      SliverSafeArea(
                        top: false,
                        bottom: false,
                        minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
                        sliver: SliverList.separated(
                          itemCount: list.length,
                          separatorBuilder: (context, index) => const Gap(Spacing.normal),
                          itemBuilder: (context, index) {
                            final item = list[index];
                            final requestedOn = item.createdAt == null
                                ? '—'
                                : (item.createdAt ?? DateTime.now()).convertUtcToZone(timezone, 'dd/MM/yyyy HH:mm');
                            final canAct = AccountDeleteRequestListView.canCompanyAct(item, context) && canApproveReject;

                            return _AccountDeleteRequestListItem(
                              item: item,
                              requestedOn: requestedOn,
                              canAct: canAct,
                              showSiteDetails: AccountDeleteRequestListView.showsSiteDetails(
                                item,
                                requesterUserType: widget.requesterUserType,
                              ),
                              showSiteStatus: AccountDeleteRequestListView.showsSiteStatus(
                                item,
                                requesterUserType: widget.requesterUserType,
                              ),
                              onTap: () => _onView(context, item),
                              onView: () => _onView(context, item),
                              onApprove: canAct ? () => _onApprove(context, item) : null,
                              onReject: canAct ? () => _onReject(context, item) : null,
                            );
                          },
                        ),
                      ),
                      if (!state.reachAtEnd && list.isNotEmpty)
                        const SliverPadding(
                          padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                          sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                        ),
                    ],
                    SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                  ],
                ),
              ),
            );
          },
        ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AccountDeleteRequestListItem extends StatelessWidget {
  const _AccountDeleteRequestListItem({
    required this.item,
    required this.requestedOn,
    required this.canAct,
    required this.showSiteDetails,
    required this.showSiteStatus,
    required this.onTap,
    required this.onView,
    this.onApprove,
    this.onReject,
  });

  final AccountDeleteRequestModel item;
  final String requestedOn;
  final bool canAct;
  final bool showSiteDetails;
  final bool showSiteStatus;
  final VoidCallback onTap;
  final VoidCallback onView;
  final VoidCallback? onApprove;
  final VoidCallback? onReject;

  static const _headerPadding = EdgeInsets.fromLTRB(Spacing.normal, Spacing.normal, Spacing.normal, Spacing.medium);
  static const _sectionPadding = EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium);
  static const _footerPadding = EdgeInsets.fromLTRB(Spacing.normal, Spacing.medium, Spacing.normal, Spacing.normal);

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.55);
    final showReasons = AccountDeleteRequestListView.shouldShowReasons(item);
    final reasons = AccountDeleteRequestListView.reasonEntries(item, context.localizations);
    final showFooter = canAct;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: onTap,
                  borderRadius: showFooter
                      ? const BorderRadius.only(topLeft: RadiusValues.medium, topRight: RadiusValues.medium)
                      : ShapeBorderRadius.medium,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Padding(
                        padding: _headerPadding,
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            CircleAvatar(
                              backgroundColor: colorScheme.primary.applyOpacity(0.1),
                              radius: 22,
                              child: Icon(Icons.person_outline, size: 22, color: colorScheme.primary),
                            ),
                            const Gap(Spacing.normal),
                            Expanded(
                              child: Text(
                                item.name ?? '—',
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const CommonDivider(paddingSize: Spacing.none),
                      Padding(
                        padding: _sectionPadding,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (showSiteDetails) ...[
                              Text(
                                context.localizations.site.toUpperCase(),
                                style: textTheme.labelSmall?.copyWith(color: mutedColor, fontWeight: FontWeight.bold),
                              ),
                              const Gap(Spacing.xSmall),
                              Text(
                                item.siteName ?? '—',
                                style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                              ),
                              const Gap(Spacing.medium),
                            ],
                            Text(
                              context.localizations.requestedOn.toUpperCase(),
                              style: textTheme.labelSmall?.copyWith(color: mutedColor, fontWeight: FontWeight.bold),
                            ),
                            const Gap(Spacing.xSmall),
                            Text(requestedOn, style: textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
                          ],
                        ),
                      ),
                      const CommonDivider(paddingSize: Spacing.none),
                      Padding(
                        padding: _footerPadding,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            _AccountDeleteRequestStatusTilesRow(
                              siteStatus: item.siteStatus,
                              companyStatus: item.companyStatus,
                              showSiteStatus: showSiteStatus,
                            ),
                            if (showReasons) ...[
                              const Gap(Spacing.small),
                              _AccountDeleteRequestReasonsSection(entries: reasons),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              if (showFooter) ...[
                const CommonDivider(paddingSize: Spacing.none),
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.small, Spacing.normal, Spacing.normal),
                  child: AttendanceApprovalInlineActionButtons(onApprove: onApprove, onReject: onReject),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _AccountDeleteRequestStatusTilesRow extends StatelessWidget {
  const _AccountDeleteRequestStatusTilesRow({
    required this.siteStatus,
    required this.companyStatus,
    this.showSiteStatus = true,
  });

  final int? siteStatus;
  final int? companyStatus;
  final bool showSiteStatus;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    if (!showSiteStatus) {
      return _AccountDeleteRequestStatusTile(label: l10n.companyStatus, status: companyStatus);
    }
    return Row(
      children: [
        Expanded(
          child: _AccountDeleteRequestStatusTile(label: l10n.siteStatus, status: siteStatus),
        ),
        const Gap(Spacing.small),
        Expanded(
          child: _AccountDeleteRequestStatusTile(label: l10n.companyStatus, status: companyStatus),
        ),
      ],
    );
  }
}

class _AccountDeleteRequestStatusTile extends StatelessWidget {
  const _AccountDeleteRequestStatusTile({required this.label, required this.status});

  final String label;
  final int? status;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.45);
    final resolvedStatus = AccountDeleteRequestStatus.fromValue(status);
    final statusLabel = (resolvedStatus?.getLocalizedValue() ?? context.localizations.pending).toUpperCase();
    final statusColor = resolvedStatus?.color ?? const Color(0xFFF5AF19);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small + 2, vertical: Spacing.small),
      decoration: BoxDecoration(
        color: colorScheme.onSurface.applyOpacity(0.04),
        borderRadius: ShapeBorderRadius.medium,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: textTheme.labelSmall?.copyWith(
              color: mutedColor,
              fontWeight: FontWeight.w600,
              fontSize: 10,
              letterSpacing: 0.5,
            ),
          ),
          const Gap(3),
          Text(
            statusLabel,
            style: textTheme.bodySmall?.copyWith(color: statusColor, fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }
}

class _AccountDeleteRequestReasonsSection extends StatelessWidget {
  const _AccountDeleteRequestReasonsSection({required this.entries});

  final List<({String label, String value})> entries;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.55);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: Spacing.small,
      children: entries.map((entry) {
        return Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small + 2),
          decoration: BoxDecoration(
            color: colorScheme.onSurface.applyOpacity(0.04),
            borderRadius: ShapeBorderRadius.medium,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                entry.label,
                style: textTheme.bodySmall?.copyWith(color: mutedColor, fontWeight: FontWeight.w600),
              ),
              const Gap(Spacing.xSmall),
              Text(
                entry.value,
                style: textTheme.bodySmall?.copyWith(
                  color: colorScheme.onSurface.applyOpacity(0.7),
                  fontStyle: FontStyle.italic,
                ),
              ),
            ],
          ),
        );
      }).toList(),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: context.textTheme.labelSmall?.copyWith(
            color: context.colorScheme.onSurface.applyOpacity(0.55),
            fontWeight: FontWeight.w600,
          ),
        ),
        const Gap(Spacing.xSmall),
        Text(value, style: context.textTheme.bodyMedium),
      ],
    );
  }
}

class _RejectAccountDeleteRequestSheet extends StatefulWidget {
  const _RejectAccountDeleteRequestSheet();

  @override
  State<_RejectAccountDeleteRequestSheet> createState() => _RejectAccountDeleteRequestSheetState();
}

class _RejectAccountDeleteRequestSheetState extends State<_RejectAccountDeleteRequestSheet> {
  late final TextEditingController _reasonController;
  final _formKey = GlobalKey<FormState>();

  @override
  void initState() {
    super.initState();
    _reasonController = TextEditingController();
  }

  @override
  void dispose() {
    final reasonController = _reasonController;
    super.dispose();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      reasonController.dispose();
    });
  }

  void _close([String? result]) {
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.of(context).pop(result);
  }

  void _submit() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    _close(_reasonController.text.trim());
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final mediaQuery = MediaQuery.of(context);

    return Padding(
      padding: EdgeInsets.only(bottom: mediaQuery.viewInsets.bottom + mediaQuery.padding.bottom),
      child: Container(
        decoration: BoxDecoration(
          color: context.colorScheme.surface,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(Spacing.large)),
        ),
        padding: const EdgeInsets.all(Spacing.large),
        child: SingleChildScrollView(
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(l10n.rejectReason, style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                const Gap(Spacing.medium),
                TextFormField(
                  controller: _reasonController,
                  maxLines: 4,
                  decoration: InputDecoration(
                    hintText: l10n.rejectReason,
                    border: const OutlineInputBorder(borderRadius: ShapeBorderRadius.small),
                  ),
                  validator: (value) {
                    if (value == null || value.trim().isEmpty) {
                      return l10n.rejectReasonCannotBeEmpty;
                    }
                    return null;
                  },
                ),
                const Gap(Spacing.large),
                Row(
                  spacing: Spacing.small,
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: _close,
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          side: BorderSide(color: context.colorScheme.onPrimaryContainer),
                          shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
                        ),
                        child: Text(
                          l10n.cancel,
                          style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.onSurface),
                        ),
                      ),
                    ),
                    Expanded(
                      child: ElevatedButton(
                        onPressed: _submit,
                        style: ElevatedButtonPrimaryStyle(context, buttonColor: context.colorScheme.error),
                        child: Text(l10n.reject),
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
