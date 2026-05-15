import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart' show CommonTileButton;
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class TaskDetailsArgs {
  final String? id;

  const TaskDetailsArgs({this.id});

  Map<String, dynamic> toMap() {
    return {'id': id};
  }

  factory TaskDetailsArgs.fromMap(Map<String, dynamic> map) {
    return TaskDetailsArgs(id: map['id'] as String?);
  }
}

class TaskDetailsItemView extends StatelessWidget {
  const TaskDetailsItemView({
    super.key,
    required this.data,
    this.showEditButton = true,
    this.showDeleteButton = true,
    required this.onDeleteTap,
  });

  final ScheduleTaskResponse data;
  final bool showEditButton;
  final bool showDeleteButton;
  final VoidCallback onDeleteTap;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final status = data.status;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    bool startDateIsFutureDate = data.startDate!.toCompanyTimeZone(timezone).isAfter(getTimezoneCurrentDate(timezone));
    final l10n = context.localizations;
    final taskType = TaskType.values
        .firstWhereOrNull((element) => element.value == data.type?.value)
        ?.name
        .toLowerCase()
        .capitalize;
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: PaddingValue.normal,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CircleAvatar(
                      radius: 24,
                      backgroundColor: colorScheme.primary,
                      child: SvgImageFromAsset.square(SvgIcons.icnCalendar, size: 24, color: colorScheme.onPrimary),
                    ),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (data.guard?.name?.isNotEmpty ?? false) ...[
                            const Gap(Spacing.xSmall),
                            Row(children: [Flexible(child: Text(l10n.guardName(data.guard?.name?.capitalize ?? '')))]),
                          ],
                          const Gap(Spacing.xSmall),
                          if (data.startDate != null) ...[
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    l10n.startDateTitle,
                                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                                  ),
                                ),
                                Flexible(
                                  child: Text(
                                    ' ${data.startDate?.convertUtcToZone(timezone, 'yyyy-MM-dd')}',
                                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                                  ),
                                ),
                              ],
                            ),
                            const Gap(Spacing.xSmall),
                          ],
                          if (data.endDate != null) ...[
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    l10n.endDateTitle,
                                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                                  ),
                                ),
                                Flexible(
                                  child: Text(
                                    ' ${data.endDate?.convertUtcToZone(timezone, 'yyyy-MM-dd')}',
                                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                                  ),
                                ),
                              ],
                            ),
                            const Gap(Spacing.xSmall),
                          ],
                          if (data.type != null) ...[
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    l10n.taskTypeTitle,
                                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                                  ),
                                ),
                                Flexible(
                                  child: Text(
                                    ' $taskType ',
                                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                                  ),
                                ),
                              ],
                            ),
                            const Gap(Spacing.xSmall),
                          ],
                          Row(
                            children: [
                              Text(
                                l10n.statusTitle,
                                style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                              ),
                              const Gap(Spacing.xSmall),
                              Container(
                                padding: const EdgeInsetsDirectional.symmetric(
                                  vertical: Spacing.xSmall,
                                  horizontal: Spacing.small,
                                ),
                                decoration: BoxDecoration(
                                  borderRadius: ShapeBorderRadius.small,
                                  color: status?.color?.applyOpacity(0.1),
                                  border: Border.all(color: status?.color ?? const Color(0xFFFFFFFF)),
                                ),
                                child: Text(
                                  status?.name ?? '',
                                  style: textTheme.bodySmall?.copyWith(color: status?.color),
                                ),
                              ),
                            ],
                          ),
                          const Gap(Spacing.xSmall),
                          if (!data.note.isNullOrEmpty) ...[
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    l10n.noteTitle,
                                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                                  ),
                                ),
                                Flexible(
                                  child: Text(
                                    data.note ?? '',
                                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                                  ),
                                ),
                              ],
                            ),
                            const Gap(Spacing.xSmall),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              if (data.scheduledTaskDocuments?.isNotEmpty ?? false) ...[
                Padding(
                  padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.normal),
                  child: Text(l10n.documents),
                ),
                const Gap(Spacing.xSmall),
                Padding(
                  padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.normal),
                  child: GridView.builder(
                    physics: const NeverScrollableScrollPhysics(),
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 4,
                      crossAxisSpacing: Spacing.small,
                      mainAxisSpacing: Spacing.small,
                    ),
                    shrinkWrap: true,
                    itemBuilder: (context, index) {
                      return GestureDetector(
                        onTap: () {
                          onTapFile(
                            mediaMessage: data.scheduledTaskDocuments?[index].fileUrl ?? '',
                            context: context,
                            videoBaseUrl: AppEnvironment.fromDartEnvironment().imageBaseUrl,
                          );
                        },
                        child: NetworkImageBuilder(
                          height: 30,
                          width: 30,
                          borderRadius: ShapeBorderRadius.small,
                          imageUrl:
                              '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.scheduledTaskDocuments?[index].fileUrl}',
                          placeholderBuilder: (context) => const ImageFromAsset(AppImages.placeholder),
                        ),
                      );
                    },
                    itemCount: data.scheduledTaskDocuments?.length ?? 0,
                  ),
                ),
              ],
              if (startDateIsFutureDate) ...[
                const Gap(Spacing.medium),
                const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    Expanded(
                      child: CommonTileButton(
                        onTap: onDeleteTap,
                        text: context.localizations.delete,
                        color: colorScheme.error,
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class TaskDetailsShimmer extends StatelessWidget {
  const TaskDetailsShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: PaddingValue.normal,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    IconShimmer(size: 48), // avatar shimmer
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 120), // Title
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 200), // Description
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 140), // Date range
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 160), // Guard name
                          Gap(Spacing.xSmall),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  SizedBox(height: 40, child: VerticalDivider(color: Colors.transparent)),
                  Expanded(child: Center(child: TextShimmer(width: 48))),
                  // SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<void> onDeleteScheduleTask(BuildContext context, {required VoidCallback onTap}) async {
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
