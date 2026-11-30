import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/profile_update_request_model.dart';
import 'package:security_saas/src/data/repository/profile_update_request_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_details_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:security_saas/src/utils/log.dart';

class ProfileUpdateRequestDetailsScreen extends StatefulWidget {
  const ProfileUpdateRequestDetailsScreen({super.key, required this.item}) : requestId = null;

  const ProfileUpdateRequestDetailsScreen.fromNotification({super.key, required String this.requestId}) : item = null;

  final ProfileUpdateRequestModel? item;
  final String? requestId;

  @override
  State<ProfileUpdateRequestDetailsScreen> createState() => _ProfileUpdateRequestDetailsScreenState();
}

class _ProfileUpdateRequestDetailsScreenState extends State<ProfileUpdateRequestDetailsScreen> {
  late final TextEditingController _rejectionReasonController;

  ProfileUpdateRequestBloc? _ownedBloc;
  late final ProfileUpdateRequestDetailsCubit _detailsCubit;

  ProfileUpdateRequestModel? get _resolvedItem => _detailsCubit.state.item ?? widget.item;

  @override
  void initState() {
    super.initState();
    _rejectionReasonController = TextEditingController();
    Log.debug('ProfileUpdateRequestDetailsScreen → requestId=${widget.requestId}, hasItem=${widget.item != null}');
    
    final fetchId = widget.requestId ?? widget.item?.id ?? '';
    _detailsCubit = ProfileUpdateRequestDetailsCubit(
      repository: RepositoryProvider.of<ProfileUpdateRequestRepository>(context),
      requestId: fetchId,
    );
    
    if (widget.item == null && fetchId.isEmpty) {
      // On hot restart, go back to home cleanly
      Log.error('ProfileUpdateRequestDetailsScreen → requestId is null/empty, redirecting to home!');
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          context.go('/home');
        }
      });
    } else if (widget.item == null) {
      _ownedBloc = ProfileUpdateRequestBloc(
        repository: RepositoryProvider.of<ProfileUpdateRequestRepository>(context),
        companyRepository: RepositoryProvider.of<CompanyRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      );
    }
  }

  @override
  void dispose() {
    _rejectionReasonController.dispose();
    _ownedBloc?.close();
    _detailsCubit.close();
    super.dispose();
  }

  Future<void> _onApprove(BuildContext context, ProfileUpdateRequestBloc bloc) async {
    final localizations = context.localizations;
    await showDialog<void>(
      context: context,
      builder: (ctx) {
        return CustomAlertDialog(
          icon: LottieBuilder.asset(LottieFiles.success, fit: BoxFit.cover, height: 120),
          title: localizations.approveRequestTitle,
          description: localizations.approveRequestDescription,
          action: Row(
            spacing: Spacing.small,
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () => ctx.pop(),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    side: BorderSide(color: ctx.colorScheme.onPrimaryContainer),
                    shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
                  ),
                  child: Text(
                    localizations.cancel,
                    style: ctx.textTheme.labelLarge?.copyWith(color: ctx.colorScheme.onSurface),
                  ),
                ),
              ),
              Expanded(
                child: ElevatedButton(
                  onPressed: () async {
                    ctx.pop();

                    final success = await bloc.approveRequest(requestId: _resolvedItem?.id ?? '');
                    if (success && context.mounted) {
                      showSuccessMessage(context: context, content: localizations.requestApprovedSuccess);
                      context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                      context.pop(true);
                    }
                  },
                  style: ElevatedButtonPrimaryStyle(ctx, buttonColor: AppColors.green),
                  child: Text(localizations.approve),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<void> _onReject(BuildContext context, ProfileUpdateRequestBloc bloc, String reason) async {
    final success = await bloc.rejectRequest(requestId: _resolvedItem?.id ?? '', rejectionReason: reason);
    if (success && context.mounted) {
      showSuccessMessage(context: context, content: context.localizations.requestRejectedSuccess);
      context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
      context.pop(true);
    }
  }

  void _showRejectionBottomSheet(BuildContext context, ProfileUpdateRequestBloc bloc) {
    _rejectionReasonController.clear();
    final formKey = GlobalKey<FormState>();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return Form(
          key: formKey,
          child: Container(
            decoration: BoxDecoration(
              color: ctx.colorScheme.surface,
              borderRadius: const BorderRadius.vertical(top: Radius.circular(Spacing.large)),
            ),
            padding: EdgeInsets.fromLTRB(
              Spacing.large,
              Spacing.large,
              Spacing.large,
              MediaQuery.of(ctx).viewInsets.bottom + MediaQuery.of(ctx).padding.bottom + Spacing.large,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        ctx.localizations.rejectProfileRequestTitle,
                        style: ctx.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                      ),
                      IconButton(onPressed: ctx.pop, icon: const Icon(Icons.close)),
                    ],
                  ),
                  const Gap(Spacing.medium),

                  _buildSummaryCard(ctx),
                  const Gap(Spacing.medium),

                  Text(
                    ctx.localizations.rejectionReasonRequired,
                    style: ctx.textTheme.labelMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: ctx.colorScheme.onSurface,
                    ),
                  ),
                  const Gap(4),
                  CommonTextField(
                    controller: _rejectionReasonController,
                    hintText: ctx.localizations.rejectionReasonHint,
                    maxLines: 3,
                    keyboardType: TextInputType.multiline,
                    textInputAction: TextInputAction.newline,
                    validator: (value) {
                      final reason = value?.trim() ?? '';
                      if (reason.isEmpty) return ctx.localizations.rejectionReasonEmptyError;
                      if (reason.length < 10) return ctx.localizations.rejectionReasonMinLengthError;
                      return null;
                    },
                  ),
                  const Gap(Spacing.large),

                  Row(
                    spacing: Spacing.medium,
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: ctx.pop,
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            side: BorderSide(color: ctx.colorScheme.onPrimaryContainer),
                            shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
                          ),
                          child: Text(
                            ctx.localizations.cancel,
                            style: ctx.textTheme.labelLarge?.copyWith(color: ctx.colorScheme.onSurface),
                          ),
                        ),
                      ),
                      Expanded(
                        child: ElevatedButton(
                          onPressed: () {
                            if (!(formKey.currentState?.validate() ?? false)) return;
                            final reason = _rejectionReasonController.text.trim();
                            ctx.pop();
                            _onReject(context, bloc, reason);
                          },
                          style: ElevatedButtonPrimaryStyle(ctx, buttonColor: ctx.colorScheme.error),
                          child: Text(ctx.localizations.reject),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildSummaryCard(BuildContext context) {
    final item = _resolvedItem;
    if (item == null) return const SizedBox.shrink();
    final companyStatus = CompanyProfileUpdateRequestStatus.fromValue(item.companyStatus);
    final siteStatus = SiteProfileUpdateRequestStatus.fromValue(item.siteStatus);
    final ThemeData(:colorScheme) = context.theme;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();

    return CommonCard(
      child: Padding(
        padding: const EdgeInsets.all(Spacing.medium),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                item.employee?.profileImage.isNullOrEmpty == false
                    ? GestureDetector(
                        onTap: () {
                          showDialog<void>(
                            context: context,
                            builder: (ctx) => Dialog(
                              backgroundColor: Colors.transparent,
                              insetPadding: EdgeInsets.zero,
                              child: Stack(
                                children: [
                                  Center(
                                    child: NetworkImageBuilder(
                                      imageUrl:
                                          '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${item.employee?.profileImage}',
                                      fit: BoxFit.contain,
                                      placeholderBuilder: (context) => const CircularProgressIndicator(),
                                    ),
                                  ),
                                  Positioned(
                                    top: Spacing.large,
                                    right: Spacing.large,
                                    child: IconButton(
                                      onPressed: () => ctx.pop(),
                                      icon: const Icon(Icons.close, color: Colors.white, size: 30),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                        child: Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.2)),
                          ),
                          child: ClipOval(
                            child: NetworkImageBuilder(
                              imageUrl:
                                  '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${item.employee?.profileImage}',
                              fit: BoxFit.cover,
                              height: 48,
                              width: 48,
                              placeholderBuilder: (context) => const UserAvatar(),
                            ),
                          ),
                        ),
                      )
                    : CircleAvatar(
                        backgroundColor: colorScheme.primary.applyOpacity(0.1),
                        radius: 24,
                        child: Icon(Icons.person_outline, size: 24, color: colorScheme.onPrimaryContainer),
                      ),
                const Gap(Spacing.normal),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        item.employee?.name ?? '—',
                        style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const CommonDivider(paddingSize: Spacing.medium),
            Row(
              children: [
                Expanded(
                  child: Row(
                    children: [
                      Icon(Icons.business_outlined, size: 18, color: colorScheme.onPrimaryContainer.applyOpacity(0.7)),
                      const Gap(8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              context.localizations.site,
                              style: context.textTheme.labelSmall?.copyWith(color: colorScheme.onPrimaryContainer),
                            ),
                            Text(
                              item.site?.name ?? '—',
                              style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: Row(
                    children: [
                      Icon(
                        Icons.calendar_today_outlined,
                        size: 16,
                        color: colorScheme.onPrimaryContainer.applyOpacity(0.7),
                      ),
                      const Gap(8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              context.localizations.requestedOn,
                              style: context.textTheme.labelSmall?.copyWith(color: colorScheme.onPrimaryContainer),
                            ),
                            Text(
                              (item.createdAt ?? DateTime.now()).convertUtcToZone(timezone),
                              style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const CommonDivider(paddingSize: Spacing.medium),
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        context.localizations.siteStatus,
                        style: context.textTheme.labelSmall?.copyWith(
                          color: colorScheme.onSurface.applyOpacity(0.5),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const Gap(6),
                      _StatusBadge(status: siteStatus),
                    ],
                  ),
                ),
                Container(height: 36, width: 1, color: colorScheme.outlineVariant.applyOpacity(0.5)),
                const Gap(Spacing.large),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        context.localizations.companyStatus,
                        style: context.textTheme.labelSmall?.copyWith(
                          color: colorScheme.onSurface.applyOpacity(0.5),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const Gap(6),
                      _StatusBadge(status: companyStatus),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  String _formatFieldName(String? raw) {
    if (raw == null || raw.isEmpty) return '—';
    final spaced = raw.replaceAllMapped(RegExp(r'([A-Z])'), (m) => ' ${m.group(0)}');
    return spaced.trim().split(' ').map((w) => w.capitalize).join(' ');
  }

  String _formatValueText(String? value) {
    if (value == null || value.isEmpty || value == '—') return '—';
    try {
      final dateTime = DateTime.parse(value);
      if (value.contains('T') && (value.endsWith('Z') || value.contains('+') || value.contains('-'))) {
        return DateFormat('dd MMM yyyy').format(dateTime.toLocal());
      }
    } catch (_) {}
    return value;
  }

  Widget _buildChangeDiffRow(
    BuildContext context, {
    required String fieldName,
    required String currentVal,
    required String requestedVal,
  }) {
    final isImageField =
        fieldName.toLowerCase().contains('image') ||
        fieldName.toLowerCase().contains('photo') ||
        fieldName.toLowerCase().contains('profile') ||
        currentVal.startsWith('http://') ||
        currentVal.startsWith('https://') ||
        requestedVal.startsWith('http://') ||
        requestedVal.startsWith('https://');

    if (isImageField) {
      String currentUrl = currentVal;
      if (currentUrl.isNotEmpty && !currentUrl.startsWith('http')) {
        currentUrl = '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$currentUrl';
      }
      String requestedUrl = requestedVal;
      if (requestedUrl.isNotEmpty && !requestedUrl.startsWith('http')) {
        requestedUrl = '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$requestedUrl';
      }

      return Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          // Current Image Box
          Expanded(
            child: Column(
              children: [
                Text(
                  context.localizations.currentLabel,
                  style: context.textTheme.bodySmall?.copyWith(
                    color: context.colorScheme.onSurface.applyOpacity(0.55),
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const Gap(Spacing.small),
                Container(
                  padding: const EdgeInsets.all(3),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: context.colorScheme.outlineVariant, width: 1.5),
                  ),
                  child: NetworkImageBuilder.circle(
                    imageUrl: currentUrl,
                    size: 80,
                    placeholderBuilder: (context) => Container(
                      height: 80,
                      width: 80,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: context.colorScheme.surfaceContainerHighest,
                      ),
                      child: Center(child: Icon(Icons.person, size: 40, color: context.colorScheme.onPrimaryContainer)),
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Arrow indicator in circle
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: context.colorScheme.surface,
              border: Border.all(color: context.colorScheme.outline.applyOpacity(0.12)),
            ),
            child: Icon(Icons.arrow_forward_rounded, size: 16, color: context.colorScheme.primary),
          ),

          // Requested Image Box
          Expanded(
            child: Column(
              children: [
                Text(
                  context.localizations.newLabel,
                  style: context.textTheme.bodySmall?.copyWith(
                    color: StatusColor.of(context).success,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const Gap(Spacing.small),
                Container(
                  padding: const EdgeInsets.all(3),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: StatusColor.of(context).success.applyOpacity(0.5), width: 2),
                  ),
                  child: NetworkImageBuilder.circle(
                    imageUrl: requestedUrl,
                    size: 80,
                    placeholderBuilder: (context) => Container(
                      height: 80,
                      width: 80,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: context.colorScheme.surfaceContainerHighest,
                      ),
                      child: Center(child: Icon(Icons.person, size: 40, color: context.colorScheme.onSurfaceVariant)),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      );
    }

    // Text diff
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        // Current value card
        Expanded(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: context.colorScheme.surfaceContainer.applyOpacity(0.4),
              borderRadius: ShapeBorderRadius.small,
              border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.4)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  context.localizations.currentLabel,
                  style: context.textTheme.labelSmall?.copyWith(
                    color: context.colorScheme.onSurface.applyOpacity(0.5),
                    fontWeight: FontWeight.w600,
                    fontSize: 10,
                  ),
                ),
                const Gap(4),
                Text(
                  currentVal.isNotEmpty ? currentVal : '—',
                  style: context.textTheme.bodyMedium?.copyWith(
                    color: context.colorScheme.onSurface.applyOpacity(0.85),
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        ),

        // Arrow indicator in the middle
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.small),
          child: Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: context.colorScheme.surface,
              border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.12)),
            ),
            child: Icon(Icons.arrow_forward_rounded, size: 14, color: context.colorScheme.onPrimaryContainer),
          ),
        ),

        // New value card
        Expanded(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: StatusColor.of(context).success.applyOpacity(0.04),
              borderRadius: ShapeBorderRadius.small,
              border: Border.all(color: StatusColor.of(context).success.applyOpacity(0.18)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  context.localizations.newLabel,
                  style: context.textTheme.labelSmall?.copyWith(
                    color: StatusColor.of(context).success,
                    fontWeight: FontWeight.bold,
                    fontSize: 10,
                  ),
                ),
                const Gap(4),
                Text(
                  requestedVal.isNotEmpty ? requestedVal : '—',
                  style: context.textTheme.bodyMedium?.copyWith(
                    color: StatusColor.of(context).success,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final bloc = _ownedBloc ?? (widget.item != null ? context.read<ProfileUpdateRequestBloc>() : null);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView =
        !isSupervisor || rolePermissionList.contains(RolePermissionEnum.profileUpdateRequestList.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: context.localizations.profileUpdateRequests),
        body: const AccessDeniedView(),
      );
    }

    return BlocProvider.value(
      value: _detailsCubit,
      child: Scaffold(
        appBar: CustomAppBar(title: context.localizations.profileUpdateRequests),
        body: SafeArea(child: _buildBody(context, bloc)),
      ),
    );
  }

  Widget _buildBody(BuildContext context, ProfileUpdateRequestBloc? bloc) {
    return BlocBuilder<ProfileUpdateRequestDetailsCubit, ProfileUpdateRequestDetailsState>(
      builder: (context, detailsState) {
        if (_resolvedItem == null) {
          if (detailsState.loading) {
            return const Center(child: CircularProgressIndicator());
          }
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(Spacing.large),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.error_outline, size: 56, color: context.colorScheme.error),
                  const Gap(Spacing.medium),
                  Text(
                    context.localizations.unknownErrorTitle,
                    textAlign: TextAlign.center,
                    style: context.textTheme.bodyMedium,
                  ),
                  const Gap(Spacing.large),
                  ElevatedButton.icon(
                    onPressed: () => context.read<ProfileUpdateRequestDetailsCubit>().fetchRequestById(),
                    icon: const Icon(Icons.refresh),
                    label: Text(context.localizations.retry),
                  ),
                ],
              ),
            ),
          );
        }

        final activeBloc = bloc ?? context.read<ProfileUpdateRequestBloc>();

        return BlocBuilder<ProfileUpdateRequestBloc, PaginationListState<ProfileUpdateRequestModel>>(
          bloc: activeBloc,
          builder: (context, state) {
            final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
            final rolePermissionList = context.select<UserProfileBloc, List<String>>(
              (value) => value.state.rolePermissionList,
            );
            final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
            final isSupervisor = userType == UserType.companyRole;
            final isSite = userType == UserType.siteSupervisor;
            final isCompany = userType == UserType.company;
            final isCompanyActor = isCompany || isSupervisor;
            final canUpdate =
                !isSupervisor || rolePermissionList.contains(RolePermissionEnum.profileUpdateRequestManage.key);

            final index = state.data.indexWhere((e) => e.id == _resolvedItem?.id);
            final currentItem = index != -1 ? state.data[index] : _resolvedItem!;
            final currentIsPending =
                (isCompanyActor &&
                    (currentItem.companyStatus == CompanyProfileUpdateRequestStatus.pending.value ||
                        currentItem.companyStatus == null)) ||
                (isSite &&
                    (currentItem.siteStatus == SiteProfileUpdateRequestStatus.pending.value ||
                        currentItem.companyStatus == null));
            final currentHasRejectionReason =
                currentItem.rejectionReason != null && currentItem.rejectionReason!.trim().isNotEmpty;

            return Column(
              children: [
                if (detailsState.loading)
                  LinearProgressIndicator(
                    minHeight: 2,
                    color: context.colorScheme.primary.applyOpacity(0.5),
                    backgroundColor: Colors.transparent,
                  ),
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(Spacing.large),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _buildSummaryCard(context),
                        const Gap(Spacing.large),

                        // Changes Card
                        if (currentItem.changes != null && currentItem.changes!.isNotEmpty) ...[
                          CommonCard(
                            child: Padding(
                              padding: const EdgeInsets.all(Spacing.medium),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    context.localizations.requestedChangesCaps
                                        .split(' ')
                                        .map((w) => w.toLowerCase().capitalize)
                                        .join(' '),
                                    style: context.textTheme.titleMedium?.copyWith(
                                      fontWeight: FontWeight.bold,
                                      color: context.colorScheme.onPrimaryContainer,
                                    ),
                                  ),
                                  const CommonDivider(paddingSize: Spacing.medium),
                                  ...currentItem.changes!.indexed.map((entry) {
                                    final (index, change) = entry;
                                    final isLast = index == currentItem.changes!.length - 1;

                                    final title = _formatFieldName(change.field);
                                    final currentVal = _formatValueText(change.currentValue);
                                    final requestedVal = _formatValueText(change.requestedValue);

                                    return Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          title,
                                          style: context.textTheme.labelMedium?.copyWith(
                                            color: context.colorScheme.onSurface.applyOpacity(0.55),
                                            fontWeight: FontWeight.bold,
                                          ),
                                        ),
                                        const Gap(8),
                                        _buildChangeDiffRow(
                                          context,
                                          fieldName: change.field ?? '',
                                          currentVal: currentVal,
                                          requestedVal: requestedVal,
                                        ),
                                        if (!isLast) const CommonDivider(paddingSize: Spacing.medium),
                                      ],
                                    );
                                  }),
                                ],
                              ),
                            ),
                          ),
                          const Gap(Spacing.large),
                        ],

                        // Rejection Reason Box
                        if (currentHasRejectionReason) ...[
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(Spacing.medium),
                            decoration: BoxDecoration(
                              color: context.colorScheme.error.applyOpacity(0.08),
                              borderRadius: ShapeBorderRadius.small,
                              border: Border.all(color: context.colorScheme.error.applyOpacity(0.3)),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  context.localizations.rejectionReason,
                                  style: context.textTheme.labelSmall?.copyWith(
                                    color: context.colorScheme.error,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const Gap(4),
                                Text(currentItem.rejectionReason!, style: context.textTheme.bodySmall),
                              ],
                            ),
                          ),
                          const Gap(Spacing.large),
                        ],
                      ],
                    ),
                  ),
                ),

                // Action Buttons
                if (currentIsPending && canUpdate)
                  Container(
                    padding: const EdgeInsets.all(Spacing.large),
                    decoration: BoxDecoration(
                      color: context.colorScheme.surface,
                      border: Border(top: BorderSide(color: context.colorScheme.outline.applyOpacity(0.12))),
                    ),
                    child: Row(
                      spacing: Spacing.medium,
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () {
                              _showRejectionBottomSheet(context, activeBloc);
                            },
                            style: OutlinedButton.styleFrom(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              side: BorderSide(color: context.colorScheme.error),
                              shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
                            ),
                            child: Text(
                              context.localizations.reject,
                              style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.error),
                            ),
                          ),
                        ),
                        Expanded(
                          child: ElevatedButton(
                            onPressed: () => _onApprove(context, activeBloc),
                            style: ElevatedButtonPrimaryStyle(context, buttonColor: AppColors.green),
                            child: Text(context.localizations.approve),
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            );
          },
        );
      },
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({this.status});

  final dynamic status;

  @override
  Widget build(BuildContext context) {
    final String label = (status?.getLocalizedValue() as String?) ?? context.localizations.pending;
    final Color color = (status?.color as Color?) ?? const Color(0xFFF5AF19);

    return Container(
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.small,
        color: color.applyOpacity(0.06),
        border: Border.all(color: color.applyOpacity(0.2), width: 1),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Container(
            width: 7,
            height: 7,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const Gap(6),
          Text(
            label,
            style: context.textTheme.labelSmall?.copyWith(
              color: color,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.2,
            ),
          ),
        ],
      ),
    );
  }
}
