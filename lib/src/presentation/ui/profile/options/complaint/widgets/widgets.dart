import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class ComplaintListItemView extends StatelessWidget {
  const ComplaintListItemView({
    super.key,
    required this.data,
    this.onUpdateTap,
    this.isDetailView = false,
    this.onInfoIconTap,
    this.onTapDelete,
    this.showDeleteButton = true,
    this.showEditButton = true,
    this.showInfoButton = true,
  });

  final ComplaintResponseData data;
  final VoidCallback? onUpdateTap;
  final VoidCallback? onInfoIconTap;
  final bool isDetailView;
  final bool showDeleteButton;
  final bool showEditButton;
  final bool showInfoButton;
  final VoidCallback? onTapDelete;

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final hasDocs = data.documents?.isNotEmpty ?? false;
    final hasReplyDocs = data.replyDocuments?.isNotEmpty ?? false;
    return CommonCard(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: PaddingValue.medium,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        data.subject ?? '',
                        style: textTheme.titleMedium?.copyWith(color: scheme.onSurface, fontWeight: FontWeight.w600),
                      ),
                    ),
                    Row(
                      spacing: Spacing.small,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: data.status?.color.applyOpacity(0.4),
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            data.status?.name ?? ComplaintStatus.pending.name,
                            style: textTheme.bodySmall?.copyWith(
                              color: data.status?.color,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                        if (!isDetailView&&showInfoButton)
                          GestureDetector(onTap: onInfoIconTap, child: const SvgImageFromAsset(SvgIcons.icnInfo)),
                      ],
                    ),
                  ],
                ),
                const Gap(Spacing.small),
                // User Info
                Row(
                  children: [
                    Flexible(
                      child: ClipOval(
                        child:
                            (data.user?.profileImage ?? '').isNotEmpty
                                ? NetworkImageBuilder(
                                  imageUrl:
                                      '${AppEnvironment.fromDartEnvironment().apiBaseUrl}/uploads/${data.user?.profileImage}',
                                  height: 96,
                                  width: 96,
                                  fit: BoxFit.cover,
                                  placeholderBuilder:
                                      (context) => const SizedBox(
                                        height: 96,
                                        width: 96,
                                        child: Center(child: CircularProgressIndicator()),
                                      ),
                                )
                                : CircleAvatar(
                                  radius: 29,
                                  child: Text(
                                    (data.user?.name ?? '').toDefaultProfile(),
                                    style: TextStyle(color: context.colorScheme.onPrimary),
                                  ),
                                ),
                      ),
                    ),
                    const Gap(Spacing.small),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(data.user?.name ?? '-', style: textTheme.bodyMedium),
                        Text(
                          data.user?.email ?? '-',
                          style: textTheme.bodySmall?.copyWith(color: scheme.onSurfaceVariant),
                        ),
                        Text(
                          data.user?.mobile ?? '-',
                          style: textTheme.bodySmall?.copyWith(color: scheme.onSurfaceVariant),
                        ),
                      ],
                    ),
                  ],
                ),

                if (isDetailView) ...[
                  // Description
                  const Gap(Spacing.xSmall),
                  Text(context.localizations.description, style: textTheme.titleSmall),
                  const Gap(Spacing.small),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(color: scheme.surface, borderRadius: BorderRadius.circular(8)),
                    child: Text(data.description ?? '-', style: textTheme.bodyMedium),
                  ),

                  // Attachments
                  if (hasDocs) ...[
                    const Gap(Spacing.small),
                    Text(
                      context.localizations.attachments(hasDocs ? data.documents!.length : 0),
                      style: textTheme.titleSmall,
                    ),
                    const Gap(Spacing.small),
                    BuildFileGrid(
                      showUploadFileButton: false,
                      showRemoveImageButton: false,
                      onDocumentTap:
                          (filePath) => context.push('${context.currentPath}/document-view', extra: filePath),
                      onRemoveFile: (index) {},
                      selectImageList: data.documents?.map((e) => e.fileUrl).toList() as List<dynamic>,
                      onAddMoreDocuments: () {},
                    ),
                  ],

                  // Reply
                  if (data.reply?.isNotEmpty ?? false) ...[
                    const Gap(Spacing.small),
                    Text(context.localizations.companyReply, style: textTheme.titleSmall),
                    const Gap(Spacing.small),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: scheme.surface, // light green background
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(data.reply!, style: textTheme.bodyMedium),
                    ),
                  ],

                  // Reply Documents
                  if (hasReplyDocs) ...[
                    const Gap(Spacing.small),
                    Text(
                      context.localizations.replyAttachments(hasReplyDocs ? data.replyDocuments!.length : 0),
                      style: textTheme.titleSmall,
                    ),
                    const Gap(Spacing.small),
                    BuildFileGrid(
                      showUploadFileButton: false,
                      showRemoveImageButton: false,
                      onDocumentTap:
                          (filePath) => context.push('${context.currentPath}/document-view', extra: filePath),
                      onRemoveFile: (index) {},
                      selectImageList: data.replyDocuments?.map((e) => e.fileUrl).toList() as List<dynamic>,
                      onAddMoreDocuments: () {},
                    ),
                  ],

                  // Action buttons
                  const Gap(Spacing.small),
                ],
              ],
            ),
          ),
          if (isDetailView && showEditButton) ...[
            const CommonDivider(paddingSize: Spacing.none),
            CommonTileButton(onTap: onUpdateTap ?? () {}, text: context.localizations.update, color: scheme.primary),
          ] else if (showDeleteButton || showEditButton) ...[
            const CommonDivider(paddingSize: Spacing.none),
            Row(
              children: [
                if (showEditButton)
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onUpdateTap,
                      child: Text(
                        AppLocalizations.of(context).update,
                        style: context.textTheme.bodyMedium?.copyWith(color: scheme.primary),
                      ),
                    ),
                  ),
                if (showDeleteButton && showEditButton)
                  const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                if (showDeleteButton)
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onTapDelete,
                      child: Text(
                        AppLocalizations.of(context).delete,
                        style: context.textTheme.bodyMedium?.copyWith(color: scheme.error),
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class ComplaintListItemShimmer extends StatelessWidget {
  const ComplaintListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return Container(
      decoration: BoxDecoration(
        border: Border.all(color: colorScheme.surfaceContainerHigh),
        borderRadius: BorderRadius.circular(12),
        color: colorScheme.surface,
      ),
      padding: const EdgeInsets.all(16),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Subject + Status
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: TextShimmer(width: 120)),
              Gap(Spacing.small),
              BoxShimmer(width: 60, height: 20, radius: 4),
              Gap(Spacing.small),
              IconShimmer(size: 20),
            ],
          ),

          Gap(Spacing.xSmall),

          // Ticket ID placeholder
          TextShimmer(width: 120),

          Gap(Spacing.medium),

          // User Info block
          Row(
            children: [
              IconShimmer(size: 60),
              Gap(Spacing.normal),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextShimmer(width: 100),
                  Gap(Spacing.xSmall),
                  TextShimmer(width: 140),
                  Gap(Spacing.xSmall),
                  TextShimmer(width: 120),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class SliverComplaintList extends StatelessWidget {
  const SliverComplaintList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

Future<void> onDeleteTask(BuildContext context, {required VoidCallback onTap}) async {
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
                onPressed: () {
                  context.pop();
                },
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
