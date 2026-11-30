import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class SupervisorListItemView extends StatelessWidget {
  const SupervisorListItemView({
    super.key,
    required this.data,
    required this.onDeleteTap,
    required this.onEditTap,
    required this.onTapActiveInactive,
    required this.onTapChangePassword,
    this.showDeleteButton = true,
    this.showEditButton = true,
    this.showChangePasswordButton = true,
  });

  final SupervisorResponseData data;
  final VoidCallback onDeleteTap;
  final VoidCallback onEditTap;
  final VoidCallback onTapActiveInactive;
  final VoidCallback onTapChangePassword;
  final bool showDeleteButton;
  final bool showEditButton;
  final bool showChangePasswordButton;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final textTheme = context.textTheme;
    final localizations = AppLocalizations.of(context);

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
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
                        ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                        : Container(
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              border: Border.all(color: colorScheme.onSecondaryContainer),
                            ),
                            child: ClipOval(
                              child: NetworkImageBuilder(
                                imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.profileImage}',
                                fit: BoxFit.cover,
                                height: 48,
                                width: 48,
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
                              Expanded(child: Text(data.name ?? '-', style: textTheme.titleMedium)),
                              const Gap(Spacing.xSmall),
                              Row(
                                children: [
                                  Container(
                                    height: 8,
                                    width: 8,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: data.isActive == ActiveStatus.active.value
                                          ? StatusColor.of(context).success
                                          : colorScheme.error,
                                    ),
                                  ),
                                  const Gap(Spacing.xSmall),
                                  Text(
                                    data.isActive == ActiveStatus.active.value
                                        ? ActiveStatus.active.getLocalizedValue()
                                        : ActiveStatus.inactive.getLocalizedValue(),
                                    style: textTheme.bodyMedium?.copyWith(
                                      color: data.isActive == ActiveStatus.active.value
                                          ? StatusColor.of(context).success.applyOpacity(0.6)
                                          : colorScheme.error.applyOpacity(0.6),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                          CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                          if (data.mobile?.isNotEmpty ?? false)
                            iconTextRow(
                              icon: Icons.phone,
                              text: data.mobile!,
                              color: colorScheme.onPrimaryContainer,
                              textColor: colorScheme.onSurface,
                              context: context,
                            ),
                          if (data.email?.isNotEmpty ?? false)
                            iconTextRow(
                              icon: Icons.email,
                              text: data.email!,
                              color: colorScheme.onPrimaryContainer,
                              textColor: colorScheme.onSurface,
                              context: context,
                            ),
                          if (data.roleId?.roleName?.isNotEmpty ?? false)
                            iconTextRow(
                              icon: Icons.badge,
                              text: data.roleId!.roleName!,
                              color: colorScheme.onPrimaryContainer,
                              textColor: colorScheme.onSurface,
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
                      ? ActiveStatus.inactive.getLocalizedValue()
                      : ActiveStatus.active.getLocalizedValue(),
                  style: textTheme.bodyMedium?.copyWith(
                    color: data.isActive == ActiveStatus.active.value
                        ? colorScheme.error
                        : StatusColor.of(context).success,
                  ),
                ),
              ),
              if (showDeleteButton || showEditButton || showChangePasswordButton) ...[
                const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    if (showEditButton)
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: onEditTap,
                          child: Text(
                            localizations.edit,
                            style: textTheme.bodyMedium?.copyWith(color: colorScheme.onPrimaryContainer),
                          ),
                        ),
                      ),
                    if (showChangePasswordButton && showEditButton) const CommonVerticalDivider(),
                    if (showChangePasswordButton)
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: onTapChangePassword,
                          child: Text(
                            localizations.changePassword,
                            textAlign: TextAlign.center,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface),
                          ),
                        ),
                      ),
                    if (showDeleteButton && (showChangePasswordButton || showEditButton)) const CommonVerticalDivider(),
                    if (showDeleteButton)
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: onDeleteTap,
                          child: Text(
                            localizations.delete,
                            style: textTheme.bodyMedium?.copyWith(color: colorScheme.error),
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
    );
  }
}

class SupervisorListItemShimmer extends StatelessWidget {
  const SupervisorListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          padding: EdgeInsetsDirectional.only(start: Spacing.normal, end: Spacing.normal, top: Spacing.normal),
          child: Column(
            children: [
              // Top section with avatar and content
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Avatar shimmer
                  IconShimmer(),
                  Gap(Spacing.normal),
                  // Text info section
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // Name shimmer
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            TextShimmer(width: 120),
                            Gap(Spacing.xSmall),
                            // Status shimmer
                            Row(children: [IconShimmer(size: 12), Gap(Spacing.xSmall), TextShimmer(width: 60)]),
                          ],
                        ),
                        CommonDivider(paddingSize: Spacing.xSmall),
                        // Mobile shimmer
                        TextShimmer(width: 140),
                        Gap(Spacing.xSmall),
                        // Email shimmer
                        TextShimmer(width: 180),
                        Gap(Spacing.xSmall),
                        // Role shimmer
                        TextShimmer(width: 100),
                      ],
                    ),
                  ),
                ],
              ),
              Gap(Spacing.medium),
              CommonDivider(paddingSize: Spacing.none),

              // Activate/Deactivate Button shimmer
              SizedBox(height: 50, child: Center(child: TextShimmer(width: 100))),
              CommonDivider(paddingSize: Spacing.none),
              // Edit/Delete Buttons shimmer
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 48))),
                  CommonVerticalDivider(),
                  Expanded(child: Center(child: TextShimmer(width: 48))),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Widget iconTextRow({
  required IconData icon,
  required String text,
  required Color color,
  required Color textColor,
  required BuildContext context,
  bool isReadMore = false,
}) {
  final l10n = AppLocalizations.of(context);
  return Padding(
    padding: const EdgeInsets.only(top: Spacing.xSmall),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Icon(icon, size: Spacing.normal, color: color),
        const Gap(Spacing.small),
        if (isReadMore) ...[
          Expanded(
            child: ReadMoreText(
              text,
              trimMode: TrimMode.line,
              trimLines: 2,
              trimCollapsedText: l10n.readMore,
              trimExpandedText: l10n.readLess,
              style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
              lessStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
              moreStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
            ),
          ),
        ] else ...[
          Expanded(
            child: Text(text, style: TextStyle(color: textColor)),
          ),
        ],
      ],
    ),
  );
}

class SliverSupervisorList extends StatelessWidget {
  const SliverSupervisorList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

Future<void> onDeleteSupervisor(BuildContext context, {required VoidCallback onTap}) async {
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

Future<void> onActiveInActiveSupervisor(
  BuildContext context, {
  required VoidCallback onTap,
  required bool isActive,
}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: isActive ? localizations.inactiveSupervisor : localizations.activeSupervisor,
        description: localizations.activeInactiveEmployeeDesc(
          isActive ? localizations.inActiveThisSupervisor : localizations.activeThisSupervisor,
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
