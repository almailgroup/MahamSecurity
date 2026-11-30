import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/delivery_support.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/logic/delivery_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/widgets/delivery_assign_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/widgets/delivery_form_sheet.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class DeliveryDetailsView extends StatelessWidget {
  const DeliveryDetailsView({super.key, this.delivery, this.deliveryId});

  final DeliveryRecord? delivery;
  final String? deliveryId;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => DeliveryDetailsCubit(
        repository: RepositoryProvider.of<DeliveryRepository>(context),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialDelivery: delivery,
        deliveryId: deliveryId,
      ),
      child: _DeliveryDetailsBody(deliveryId: delivery?.id ?? deliveryId ?? ''),
    );
  }
}

class _DeliveryDetailsBody extends StatelessWidget {
  const _DeliveryDetailsBody({required this.deliveryId});

  final String deliveryId;

  Future<void> _accept(BuildContext context) async {
    final l10n = context.localizations;
    final comment = await showDeliveryCommentDialog(
      context: context,
      title: l10n.deliveryAccept,
      hint: l10n.deliveryCommentHint,
      requiredComment: false,
      saveLabel: l10n.deliveryAccept,
    );
    if (comment == null || !context.mounted) return;
    final success = await context.read<DeliveryDetailsCubit>().accept(comment: comment);
    if (!context.mounted || !success) return;
    showSuccessMessage(context: context, content: l10n.deliveryAcceptedMessage);
  }

  Future<void> _transfer(BuildContext context) async {
    final l10n = context.localizations;
    final result = await showDeliveryAssignSheet(context, deliveryId: deliveryId);
    if (result == null || !context.mounted) return;
    final success = await context.read<DeliveryDetailsCubit>().assignDelivery(
      toGuardId: result.toGuardId,
      comment: result.comment,
    );
    if (!context.mounted || !success) return;
    showSuccessMessage(context: context, content: l10n.deliveryTransferredMessage);
  }

  Future<void> _receive(BuildContext context) async {
    final l10n = context.localizations;
    final result = await showDeliveryFormSheet(context, mode: DeliveryFormMode.markReceived);
    if (result == null || !context.mounted) return;
    final success = await context.read<DeliveryDetailsCubit>().markReceived(comment: result.comment, files: result.files);
    if (!context.mounted || !success) return;
    showSuccessMessage(context: context, content: l10n.deliveryReceivedMessage);
  }

  Future<void> _approve(BuildContext context) async {
    final l10n = context.localizations;
    final comment = await showDeliveryCommentDialog(
      context: context,
      title: l10n.deliveryApprove,
      hint: l10n.deliveryHandlingHint,
      requiredComment: true,
      saveLabel: l10n.deliveryApprove,
    );
    if (comment == null || !context.mounted) return;
    final success = await context.read<DeliveryDetailsCubit>().approve(comment: comment);
    if (!context.mounted || !success) return;
    showSuccessMessage(context: context, content: l10n.deliveryApprovedMessage);
  }

  Future<void> _complete(BuildContext context) async {
    final l10n = context.localizations;
    final comment = await showDeliveryCommentDialog(
      context: context,
      title: l10n.deliveryClose,
      hint: l10n.deliveryCommentHint,
      requiredComment: false,
      saveLabel: l10n.deliveryClose,
    );
    if (comment == null || !context.mounted) return;
    final success = await context.read<DeliveryDetailsCubit>().closeDelivery(comment: comment);
    if (!context.mounted || !success) return;
    showSuccessMessage(context: context, content: l10n.deliveryClosedMessage);
    context.pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final user = context.select<UserProfileBloc, UserData?>((bloc) => bloc.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((bloc) => bloc.state.rolePermissionList);
    final userType = UserType.fromValue(user?.userType);
    final isGuard = userType == UserType.guard;
    final isClient = userType == UserType.siteManagement;
    final isReadOnly = userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteSupervisor;
    final canView = userType != UserType.companyRole || rolePermissionList.contains(RolePermissionEnum.deliveryView.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.deliveryDetails),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: l10n.deliveryDetails),
      body: BlocBuilder<DeliveryDetailsCubit, DeliveryDetailsState>(
        builder: (context, state) {
          final delivery = state.delivery;
          if (state.loading && delivery == null) return const Center(child: LoadingIndicator());
          final loadError = state.error;
          if (delivery == null) {
            return Center(
              child: DataErrorView(
                error: loadError ?? Exception(l10n.deliveryEmptyTitle),
                onRetry: () {
                  if (deliveryId.isNotEmpty) context.read<DeliveryDetailsCubit>().fetch(deliveryId);
                },
              ),
            );
          }

          final languageCode = context.read<CommonRepository>().getLanguageCode() ?? 'en';
          final timeZone = context.read<CommonRepository>().getCompanyTimeZone();
          final status = DeliveryStatus.fromValue(delivery.status);
          final assignedToMe = isGuard && delivery.guard?.id == user?.id;
          final canAccept = isGuard && status == DeliveryStatus.waitingForGuard;
          final canReceive = assignedToMe && status == DeliveryStatus.expected;
          final canTransfer = canReceive;
          final canApprove = isClient && status == DeliveryStatus.received;
          final canComplete = isClient && (status == DeliveryStatus.received || status == DeliveryStatus.approved);
          final showClientHint = isGuard && (status == DeliveryStatus.received || status == DeliveryStatus.approved);
          final showViewOnly = isReadOnly && status != DeliveryStatus.completed;

          return SafeArea(
            top: false,
            child: Column(
            children: [
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(Spacing.large),
                  children: [
                    _Line(label: l10n.deliveryStatus, value: deliveryStatusLabel(l10n, delivery.status)),
                    _Line(label: l10n.deliveryOrigin, value: deliveryOriginLabel(l10n, delivery.origin)),
                    _Line(label: l10n.deliveryKind, value: delivery.deliveryType?.titleFor(languageCode) ?? '—'),
                    _Line(label: l10n.deliverySite, value: _name(delivery.site)),
                    _Line(label: l10n.deliveryGuard, value: _name(delivery.guard)),
                    if (delivery.expectedAt != null)
                      _Line(
                        label: l10n.deliveryExpectedTime,
                        value: formatDeliveryWhen(delivery.expectedAt, timeZone, languageCode),
                      ),
                    if (delivery.comment.trim().isNotEmpty) _Line(label: l10n.deliveryComment, value: delivery.comment),
                    if (canAccept) ...[
                      const Gap(Spacing.medium),
                      Text(l10n.deliveryAcceptHint, style: context.textTheme.bodySmall),
                    ],
                    if (canReceive) ...[
                      const Gap(Spacing.medium),
                      Text(l10n.deliveryReminderHint, style: context.textTheme.bodySmall),
                    ],
                    if (canTransfer) ...[
                      const Gap(Spacing.small),
                      Text(l10n.deliveryTransferHint, style: context.textTheme.bodySmall),
                    ],
                    if (showClientHint) ...[
                      const Gap(Spacing.medium),
                      Text(l10n.deliveryClientWillClose, style: context.textTheme.bodySmall),
                    ],
                    if (showViewOnly) ...[
                      const Gap(Spacing.medium),
                      Text(l10n.deliveryViewOnly, style: context.textTheme.bodySmall),
                    ],
                    const Gap(Spacing.large),
                    _HistoryTimeline(
                      activities: delivery.activities,
                      originalComment: delivery.comment,
                      timeZone: timeZone,
                      languageCode: languageCode,
                    ),
                  ],
                ),
              ),
              if (canAccept || canReceive || canTransfer || canApprove || canComplete)
                SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.all(Spacing.large),
                    child: Row(
                      children: [
                        if (canAccept)
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () => _accept(context),
                              style: ElevatedButtonPrimaryStyle(context),
                              child: Text(l10n.deliveryAccept),
                            ),
                          ),
                        if (canTransfer) ...[
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () => _transfer(context),
                              style: ElevatedButtonSecondaryStyle(context),
                              child: Text(l10n.deliveryTransfer),
                            ),
                          ),
                          if (canReceive) const Gap(Spacing.small),
                        ],
                        if (canReceive)
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () => _receive(context),
                              style: ElevatedButtonPrimaryStyle(context),
                              child: Text(l10n.deliveryMarkReceived),
                            ),
                          ),
                        if (canApprove) ...[
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () => _approve(context),
                              style: ElevatedButtonPrimaryStyle(context),
                              child: Text(l10n.deliveryApprove),
                            ),
                          ),
                          if (canComplete) const Gap(Spacing.small),
                        ],
                        if (canComplete)
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () => _complete(context),
                              style: canApprove ? ElevatedButtonSecondaryStyle(context) : ElevatedButtonPrimaryStyle(context),
                              child: Text(l10n.deliveryClose),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
          );
        },
      ),
    );
  }

  String _name(DeliveryPerson? person) {
    final name = person?.name.trim() ?? '';
    return name.isEmpty ? '—' : name;
  }
}

class _Line extends StatelessWidget {
  const _Line({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.small),
      child: RichText(
        text: TextSpan(
          style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface),
          children: [
            TextSpan(text: '$label: ', style: TextStyle(color: context.colorScheme.onSurfaceVariant)),
            TextSpan(text: value),
          ],
        ),
      ),
    );
  }
}

class _DocumentRow extends StatelessWidget {
  const _DocumentRow({required this.documents});

  final List<DeliveryDocument> documents;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: Spacing.small,
      runSpacing: Spacing.small,
      children: documents.map((document) {
        final url = deliveryMediaUrl(document.fileUrl);
        return InkWell(
          onTap: () => context.push('${context.currentPath}/document-view', extra: document.fileUrl),
          child: document.isImage
              ? ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: NetworkImageBuilder.square(
                    imageUrl: url,
                    size: 64,
                    placeholderBuilder: (_) => const SizedBox(width: 64, height: 64),
                  ),
                )
              : Container(
                  width: 64,
                  height: 64,
                  alignment: Alignment.center,
                  padding: const EdgeInsets.all(Spacing.xSmall),
                  decoration: BoxDecoration(
                    border: Border.all(color: context.colorScheme.outlineVariant),
                    borderRadius: BorderRadius.circular(8),
                    color: context.colorScheme.surfaceContainerHighest,
                  ),
                  child: _fileLabel(context, document),
                ),
        );
      }).toList(),
    );
  }

  Widget _fileLabel(BuildContext context, DeliveryDocument document) {
    final name = '${document.name} ${document.fileUrl}';
    if (RegExp(r'\.pdf$', caseSensitive: false).hasMatch(name)) {
      return Text('PDF', style: context.textTheme.labelSmall?.copyWith(color: const Color(0xFFDC2626), fontWeight: FontWeight.w600));
    }
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(Icons.description_outlined, size: 16, color: context.colorScheme.onSurfaceVariant),
        Text(
          document.name,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          textAlign: TextAlign.center,
          style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
        ),
      ],
    );
  }
}

class _HistoryTimeline extends StatelessWidget {
  const _HistoryTimeline({
    required this.activities,
    required this.originalComment,
    required this.timeZone,
    required this.languageCode,
  });

  final List<DeliveryActivity> activities;
  final String originalComment;
  final String timeZone;
  final String languageCode;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final sorted = [...activities]..sort((a, b) {
      final aTime = a.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      final bTime = b.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      return aTime.compareTo(bTime);
    });
    return CommonCard(
      child: Padding(
        padding: PaddingValue.medium,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(l10n.deliveryHistory, style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
            const CommonDivider(paddingSize: Spacing.medium),
            if (sorted.isEmpty)
              Center(
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: Spacing.large),
                  child: Text(
                    l10n.deliveryNoHistory,
                    style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.6)),
                  ),
                ),
              )
            else
              for (var index = 0; index < sorted.length; index++)
                _HistoryEntry(
                  activity: sorted[index],
                  isLast: index == sorted.length - 1,
                  hideComment:
                      sorted[index].action == DeliveryActivityAction.created.value &&
                      sorted[index].comment.trim() == originalComment.trim(),
                  when: formatDeliveryHistoryWhen(sorted[index].createdAt, timeZone, languageCode),
                ),
          ],
        ),
      ),
    );
  }
}

class _HistoryEntry extends StatelessWidget {
  const _HistoryEntry({required this.activity, required this.isLast, required this.hideComment, required this.when});

  final DeliveryActivity activity;
  final bool isLast;
  final bool hideComment;
  final String when;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final actor = activity.actor?.name.trim() ?? '';
    final color = _activityColor(activity.action);
    final comment = activity.comment.trim();

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              Container(
                margin: const EdgeInsets.symmetric(vertical: Spacing.xSmall),
                height: 15,
                width: 15,
                decoration: BoxDecoration(
                  color: color.applyOpacity(0.3),
                  shape: BoxShape.circle,
                  border: Border.all(color: color, width: 2),
                ),
              ),
              if (!isLast)
                Expanded(
                  child: Container(width: 1.5, color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3)),
                ),
            ],
          ),
          const Gap(Spacing.small),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: Spacing.medium),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    deliveryActivityLabel(l10n, activity.action),
                    style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                  ),
                  if (comment.isNotEmpty && !hideComment) Text(comment, style: context.textTheme.bodyMedium),
                  if (activity.documents.isNotEmpty) ...[
                    const Gap(Spacing.small),
                    _DocumentRow(documents: activity.documents),
                  ],
                  const Gap(Spacing.xSmall),
                  Text(
                    '${actor.isEmpty ? '-' : actor}  | ${when.isEmpty ? '-' : when}',
                    style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

Color _activityColor(int action) {
  return switch (DeliveryActivityAction.fromValue(action)) {
    DeliveryActivityAction.created || DeliveryActivityAction.completed => const Color(0xFF16A34A),
    DeliveryActivityAction.accepted ||
    DeliveryActivityAction.received ||
    DeliveryActivityAction.approved => const Color(0xFF3B82F6),
    DeliveryActivityAction.assigned => const Color(0xFFEA580C),
    DeliveryActivityAction.reminded => const Color(0xFFEAB308),
    _ => const Color(0xFF71717A),
  };
}

