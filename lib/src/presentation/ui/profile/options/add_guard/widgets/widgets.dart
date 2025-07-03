import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

Widget iconTextRow({
  required IconData icon,
  required String text,
  required Color color,
  required Color textColor,
  required BuildContext context,
  bool isReadMore = false,
}) {
  return Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: color),
        const Gap(Spacing.small),
        if (isReadMore) ...[
          Expanded(
            child: ReadMoreText(
              text,
              trimMode: TrimMode.Line,
              trimLines: 2,
              trimCollapsedText: AppLocalizations.of(context).readMore,
              trimExpandedText: AppLocalizations.of(context).readLess,
              style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
              lessStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
              moreStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
            ),
          ),
        ] else ...[
          Expanded(child: Text(text, style: TextStyle(color: textColor))),
        ],
      ],
    ),
  );
}

class SliverGuardList extends StatelessWidget {
  const SliverGuardList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      // minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class GuardItemView extends StatelessWidget {
  const GuardItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapActiveInactive,
    this.showDeleteButton = true,
    this.showEditButton = true,
    this.showInfoButton = true,
  });

  final GuardResponseData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;
  final VoidCallback onTapActiveInactive;
  final bool showDeleteButton;
  final bool showEditButton;
  final bool showInfoButton;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
          child: CommonCard(
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.normal,
                    end: Spacing.normal,
                    top: Spacing.normal,
                    bottom: Spacing.normal,
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: Spacing.normal,
                    children: [
                      data.profileImage.isNullOrEmpty
                          ? CircleAvatar(
                            radius: 30,
                            backgroundColor: Colors.blueAccent,
                            child: SvgImageFromAsset.square(SvgIcons.visitor, size: 30, color: colorScheme.surface),
                          )
                          : Container(
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              border: Border.all(color: colorScheme.onSecondaryContainer),
                            ),
                            child: ClipOval(
                              child: NetworkImageBuilder(
                                imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.profileImage}',
                                fit: BoxFit.cover,
                                height: 60,
                                width: 60,
                                placeholderBuilder: (context) => const UserAvatar(),
                              ),
                            ),
                          ),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(child: Text(data.name ?? '', style: context.textTheme.titleMedium)),
                                const Gap(Spacing.xSmall),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.start,
                                  children: [
                                    Container(
                                      height: 8,
                                      width: 8,
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        color:
                                            data.isActive == ActiveStatus.active.value
                                                ? StatusColor.of(context).success
                                                : context.colorScheme.error,
                                      ),
                                    ),
                                    const Gap(Spacing.xSmall),
                                    Text(
                                      data.isActive == ActiveStatus.active.value
                                          ? ActiveStatus.active.title
                                          : ActiveStatus.inactive.title,
                                      style: context.textTheme.bodyMedium?.copyWith(
                                        color:
                                            data.isActive == ActiveStatus.active.value
                                                ? StatusColor.of(context).success.applyOpacity(0.6)
                                                : context.colorScheme.error.applyOpacity(0.6),
                                      ),
                                    ),
                                    if (showInfoButton) ...[
                                      const Gap(Spacing.xSmall),
                                      GestureDetector(
                                        onTap: () => context.push('${context.currentPath}/guard-details', extra: data),
                                        child: const Icon(Icons.info_outline),
                                      ),
                                    ],
                                  ],
                                ),
                              ],
                            ),
                            CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                            iconTextRow(
                              icon: Icons.phone,
                              text: data.mobile ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                              context: context,
                            ),
                            iconTextRow(
                              icon: Icons.email,
                              text: data.email ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                              context: context,
                            ),
                            iconTextRow(
                              isReadMore: true,
                              icon: Icons.info,
                              text: (data.guard?.notes ?? '').toString(),
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                              context: context,
                            ),
                            iconTextRow(
                              icon: Icons.access_time,
                              text: (data.guard?.joinDate ?? DateTime.now()).toLocalString('yyyy-MM-dd'),
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                              context: context,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const CommonDivider(paddingSize: Spacing.none),
                TextButton(
                  style: ButtonStyle(
                    overlayColor: const WidgetStatePropertyAll(Colors.transparent),
                    fixedSize: WidgetStatePropertyAll(Size(context.width, 40)),
                  ),
                  onPressed: onTapActiveInactive,
                  child: Text(
                    data.isActive == ActiveStatus.active.value
                        ? ActiveStatus.inactive.title
                        : ActiveStatus.active.title,
                    style: context.textTheme.bodyMedium?.copyWith(
                      color: data.isActive == 1 ? context.colorScheme.error : StatusColor.of(context).success,
                    ),
                  ),
                ),
                if (showDeleteButton || showEditButton) ...[
                  const CommonDivider(paddingSize: Spacing.none),
                  Row(
                    children: [
                      if (showEditButton)
                        Expanded(
                          child: TextButton(
                            style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                            onPressed: onTapEdit,
                            child: Text(
                              AppLocalizations.of(context).edit,
                              style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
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
                              style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                            ),
                          ),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class GuardItemShimmer extends StatelessWidget {
  const GuardItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsets.all(Spacing.normal),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(child: TextShimmer(width: 120)),
                              Gap(Spacing.small),
                              TextShimmer(width: 60),
                            ],
                          ),
                          CommonDivider(paddingSize: Spacing.xSmall),
                          TextShimmer(width: 140),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 180),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 160),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 100),
                          Gap(Spacing.xSmall),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Padding(padding: EdgeInsets.symmetric(vertical: 16), child: TextShimmer(width: 100)),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                  SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<void> onDeleteGuard(BuildContext context, {required VoidCallback onTap}) async {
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

Future<void> onActiveInActiveGuard(BuildContext context, {required VoidCallback onTap, required bool isActive}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: isActive ? localizations.inactiveGuard : localizations.activeGuard,
        description: localizations.activeInactiveGuardDesc(
          isActive ? localizations.inActiveThisGuard : localizations.activeThisGuard,
        ),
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
                child: Text(isActive ? localizations.inActive : localizations.active),
              ),
            ),
          ],
        ),
      );
    },
  );
}
