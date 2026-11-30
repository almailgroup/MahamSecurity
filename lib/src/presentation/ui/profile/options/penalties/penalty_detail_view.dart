import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_bloc.dart';
import 'package:security_saas/src/presentation/logic/location_provider/location_provider_cubit.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_detail_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_detail_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/logic/penalty_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/approve_penalty_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/reject_penalty_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class PenaltyDetailScreen extends StatelessWidget {
  const PenaltyDetailScreen({super.key, required this.item});

  final PenaltyModel item;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => PenaltyDetailCubit(
        repository: RepositoryProvider.of<PenaltyRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialDetail: item,
      ),
      child: _PenaltyDetailLoader(item: item),
    );
  }
}

class _PenaltyDetailLoader extends StatefulWidget {
  const _PenaltyDetailLoader({required this.item});

  final PenaltyModel item;

  @override
  State<_PenaltyDetailLoader> createState() => _PenaltyDetailLoaderState();
}

class _PenaltyDetailLoaderState extends State<_PenaltyDetailLoader> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<PenaltyDetailCubit>().fetchDetail(widget.item.id);
    });
  }

  @override
  Widget build(BuildContext context) {
    return _PenaltyDetailView(item: widget.item);
  }
}

class _PenaltyDetailView extends StatelessWidget {
  const _PenaltyDetailView({required this.item});

  final PenaltyModel item;

  Future<void> _onApprove(BuildContext context, PenaltyModel detail) async {
    final amount = await showApprovePenaltyDialog(context: context, initialAmount: detail.penaltyAmount ?? 0);
    if (amount == null || !context.mounted) return;

    final cubit = context.read<PenaltyDetailCubit>();
    final updated = await cubit.approve(id: detail.id, companyPenaltyAmount: amount);
    if (!context.mounted || updated == null) return;

    context.read<PenaltyListBloc>().add(UpdatePenaltyItem(updated));
    showSuccessMessage(context: context, content: context.localizations.penaltyApprovedSuccessfully);
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  Future<void> _onReject(BuildContext context, PenaltyModel detail) async {
    final reason = await showRejectPenaltyDialog(context: context);
    if (reason == null || !context.mounted) return;

    final cubit = context.read<PenaltyDetailCubit>();
    final updated = await cubit.reject(id: detail.id, rejectReason: reason);
    if (!context.mounted || updated == null) return;

    context.read<PenaltyListBloc>().add(UpdatePenaltyItem(updated));
    showSuccessMessage(context: context, content: context.localizations.penaltyRejectedSuccessfully);
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  Future<void> _onRevoke(BuildContext context, PenaltyModel detail) async {
    final result = await showRevokePenaltyDialog(
      context: context,
      requireAttendanceAction: detail.isDayFinalAttendanceAction == true,
      previousActionExists: detail.hasPreviousDayFinalAction == true,
      previousActionLabel: detail.previousDayFinalActionLabel,
      previousRejectionActionType: detail.previousDayFinalRejectionActionType,
      previousPenaltyAmount: detail.previousDayFinalPenaltyAmount,
    );
    if (result == null || !context.mounted) return;

    final cubit = context.read<PenaltyDetailCubit>();
    final updated = await cubit.revoke(
      id: detail.id,
      revokeReason: result.revokeReason,
      attendanceAction: result.attendanceAction,
    );
    if (!context.mounted || updated == null) return;

    context.read<PenaltyListBloc>().add(UpdatePenaltyItem(updated));
    showSuccessMessage(context: context, content: context.localizations.penaltyRevokedSuccessfully);
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  String _formatDate(DateTime? dateTime, String timezone) {
    if (dateTime == null) return '—';
    return dateTime.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a');
  }

  String _formatAmount(num? amount) {
    if (amount == null) return '—';
    return amount.toString();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canViewDetail = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyView.key);
    final canReview =
        userType != UserType.guard &&
        userType != UserType.siteSupervisor &&
        (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyReview.key));

    if (!canViewDetail) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.penaltyDetails),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: l10n.penaltyDetails),
      bottomNavigationBar: BlocBuilder<PenaltyDetailCubit, PenaltyDetailState>(
        builder: (context, state) {
          final detail = state.detail;
          if (state.loading || detail == null) {
            return const SizedBox.shrink();
          }

          final canRevoke = canReviewPenalties(userType, rolePermissionList) && detail.isApproved;
          if (PenaltyStatusHelper.isPending(detail.status) && canReview) {
            return BottomButtonView(
              child: AttendanceApprovalInlineActionButtons(
                onReject: () => _onReject(context, detail),
                onApprove: () => _onApprove(context, detail),
              ),
            );
          }

          if (!canRevoke) {
            return const SizedBox.shrink();
          }

          return BottomButtonView(
            child: AttendanceApprovalActionButton(
              label: l10n.revoke.toUpperCase(),
              color: context.colorScheme.error,
              onPressed: () => _onRevoke(context, detail),
              textStyle: context.textTheme.labelMedium,
            ),
          );
        },
      ),
      body: BlocBuilder<PenaltyDetailCubit, PenaltyDetailState>(
        builder: (context, state) {
          if (state.loading && state.detail == null) {
            return const Center(child: LoadingIndicator());
          }

          if (state.error != null && state.detail == null) {
            return SafeArea(
              child: Center(
                child: DataErrorView(
                  error: state.error!,
                  onRetry: () => context.read<PenaltyDetailCubit>().fetchDetail(item.id),
                ),
              ),
            );
          }

          final detail = state.detail ?? item;
          final statusColor = PenaltyStatusHelper.color(detail.status, context);
          final languageCode = context.select<LocalizationBloc, String>(
            (bloc) => bloc.state.selectedLanguage.languageCode,
          );
          final penaltyOptionTitle = detail.penaltyOption?.localizedName(languageCode);

          final bottomInset = context.bottomPadding;
          return SafeArea(
            bottom: false,
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(
                Spacing.large,
                Spacing.large,
                Spacing.large,
                Spacing.xxLarge + bottomInset,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: LayoutConstraints.medium,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      CommonCard(
                        child: Padding(
                          padding: const EdgeInsets.all(Spacing.medium),
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  l10n.status,
                                  style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                ),
                              ),
                              _StatusBadge(label: PenaltyStatusHelper.label(detail.status), color: statusColor),
                            ],
                          ),
                        ),
                      ),
                      const Gap(Spacing.medium),
                      CommonCard(
                        child: Padding(
                          padding: const EdgeInsets.all(Spacing.medium),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text(
                                l10n.employee,
                                style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                              ),
                              const CommonDivider(paddingSize: Spacing.medium),
                              _DetailRow(label: l10n.employee, value: detail.displayGuardName),
                              if (detail.guard?.mobile != null)
                                _DetailRow(label: l10n.mobileNumber, value: detail.guard!.mobile!),
                              if (detail.guard?.email != null)
                                _DetailRow(label: l10n.emailLabel, value: detail.guard!.email!),
                            ],
                          ),
                        ),
                      ),
                      const Gap(Spacing.medium),
                      CommonCard(
                        child: Padding(
                          padding: const EdgeInsets.all(Spacing.medium),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text(
                                l10n.penaltyInformation,
                                style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                              ),
                              const CommonDivider(paddingSize: Spacing.medium),
                              if (penaltyOptionTitle != null && penaltyOptionTitle != '—')
                                _DetailRow(label: l10n.penaltyOption, value: penaltyOptionTitle),
                              _DetailRow(label: l10n.site, value: detail.displaySiteName),
                              _DetailRow(label: l10n.createdByLabel, value: detail.displayCreatedBy),
                              _DetailRow(label: l10n.createdDate, value: _formatDate(detail.createdAt, timezone)),
                              _DetailRow(label: l10n.penaltyComments, value: detail.comments ?? '—'),
                              if (detail.latitude != null && detail.longitude != null)
                                _PenaltyLocationSection(
                                  latitude: detail.latitude!,
                                  longitude: detail.longitude!,
                                  languageCode: languageCode,
                                ),
                              if (detail.attachments != null && detail.attachments!.isNotEmpty) ...[
                                const Gap(Spacing.small),
                                Text(
                                  l10n.documentsAttachments,
                                  style: context.textTheme.labelSmall?.copyWith(
                                    color: context.colorScheme.onSurface.applyOpacity(0.55),
                                  ),
                                ),
                                const Gap(Spacing.xSmall),
                                BuildFileGrid(
                                  showUploadFileButton: false,
                                  showRemoveImageButton: false,
                                  selectImageList: detail.attachments!
                                      .map((file) => file.fileUrl ?? file.path ?? '')
                                      .where((path) => path.isNotEmpty)
                                      .toList(),
                                  onDocumentTap: (filePath) => showPenaltyImagePreview(context, filePath),
                                  onRemoveFile: (_) {},
                                  onAddMoreDocuments: () {},
                                ),
                              ],
                              _DetailRow(
                                label: l10n.penaltyAmountLabel,
                                value: _formatAmount(detail.penaltyAmount),
                                highlight: true,
                              ),
                              if (detail.isApproved || detail.isRevoked)
                                _DetailRow(
                                  label: l10n.penaltyCompanyApprovedAmount,
                                  value: _formatAmount(detail.companyPenaltyAmount),
                                  highlight: true,
                                ),
                              if (detail.isRejected && (detail.rejectReason?.isNotEmpty ?? false))
                                _DetailRow(label: l10n.rejectReason, value: detail.rejectReason!),
                              if (detail.isRevoked) ...[
                                const Gap(Spacing.small),
                                Text(
                                  l10n.revokeDetails,
                                  style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
                                ),
                                const Gap(Spacing.small),
                                _DetailRow(label: l10n.revokedByLabel, value: detail.actionByName ?? '—'),
                                _DetailRow(label: l10n.revokedAt, value: _formatDate(detail.actionAt, timezone)),
                                _DetailRow(
                                  label: l10n.revokeReason,
                                  value: (detail.revokeReason?.trim().isNotEmpty ?? false) ? detail.revokeReason!.trim() : '—',
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _PenaltyLocationSection extends StatefulWidget {
  const _PenaltyLocationSection({
    required this.latitude,
    required this.longitude,
    required this.languageCode,
  });

  final double latitude;
  final double longitude;
  final String languageCode;

  @override
  State<_PenaltyLocationSection> createState() => _PenaltyLocationSectionState();
}

class _PenaltyLocationSectionState extends State<_PenaltyLocationSection> {
  String? _address;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadAddress();
  }

  @override
  void didUpdateWidget(covariant _PenaltyLocationSection oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.latitude != widget.latitude ||
        oldWidget.longitude != widget.longitude ||
        oldWidget.languageCode != widget.languageCode) {
      _loadAddress();
    }
  }

  Future<void> _loadAddress() async {
    if (mounted && !_loading) {
      setState(() => _loading = true);
    }
    try {
      final address = await getAddressFromCoordinates(
        latitude: widget.latitude,
        longitude: widget.longitude,
        language: widget.languageCode,
      );
      if (!mounted) return;
      setState(() {
        _loading = false;
        _address = address?.fullAddress;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    if (_loading) {
      return const Padding(
        padding: EdgeInsets.only(bottom: Spacing.small),
        child: Row(
          children: [
            LoadingIndicator(size: 18),
            Gap(Spacing.small),
            Expanded(child: TextShimmer(width: 180)),
          ],
        ),
      );
    }

    final address = _address?.trim();
    final value = address != null && address.isNotEmpty ? address : '${widget.latitude}, ${widget.longitude}';
    return _DetailRow(label: l10n.locationInformation, value: value);
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value, this.highlight = false});

  final String label;
  final String value;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    if (value.isEmpty) {
      return Padding(
        padding: const EdgeInsets.only(bottom: Spacing.small),
        child: Text(
          label,
          style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.75)),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.small),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.55)),
          ),
          const Gap(Spacing.xSmall),
          Text(
            value,
            style: (highlight ? context.textTheme.titleMedium : context.textTheme.bodyMedium)?.copyWith(
              fontWeight: highlight ? FontWeight.bold : FontWeight.w500,
              color: highlight ? context.colorScheme.primary : null,
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.xSmall),
      decoration: BoxDecoration(
        color: color.applyOpacity(0.12),
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: color.applyOpacity(0.35)),
      ),
      child: Text(
        label,
        style: context.textTheme.labelMedium?.copyWith(color: color, fontWeight: FontWeight.w600),
      ),
    );
  }
}
