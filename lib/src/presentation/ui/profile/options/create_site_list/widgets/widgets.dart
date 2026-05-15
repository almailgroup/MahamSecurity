import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class SiteItemShimmer extends StatelessWidget {
  const SiteItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            children: [
              const Padding(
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
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 140),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 140),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 90),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 150),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              const Padding(
                padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                child: TextShimmer(width: 100),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  const Expanded(child: Center(child: TextShimmer(width: 100))),
                  SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                  const Expanded(child: Center(child: TextShimmer(width: 100))),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SliverSiteList extends StatelessWidget {
  const SliverSiteList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class SiteItemView extends StatelessWidget {
  const SiteItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapActiveInactive,
    this.showEditButton = true,
    this.showDeleteButton = true,
  });

  final bool showEditButton;
  final bool showDeleteButton;
  final SiteData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapActiveInactive;
  final VoidCallback onTapDelete;

  @override
  Widget build(BuildContext context) {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final ThemeData(:colorScheme) = context.theme;
    final l10n = context.localizations;
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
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
                    children: [
                      const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnSite),
                      const Gap(Spacing.normal),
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
                                        color: data.isActive == ActiveStatus.active.value
                                            ? StatusColor.of(context).success
                                            : context.colorScheme.error,
                                      ),
                                    ),
                                    const Gap(Spacing.xSmall),
                                    Text(
                                      data.isActive == ActiveStatus.active.value
                                          ? (ActiveStatus.active.getLocalizedValue())
                                          : (ActiveStatus.inactive.getLocalizedValue()),
                                      style: context.textTheme.bodyMedium?.copyWith(
                                        color: data.isActive == ActiveStatus.active.value
                                            ? StatusColor.of(context).success.applyOpacity(0.6)
                                            : context.colorScheme.error.applyOpacity(0.6),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                            CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                            iconTextRow(
                              icon: Icons.phone,
                              text: data.mobile ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurface,
                            ),
                            iconTextRow(
                              icon: Icons.email,
                              text: data.email ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurface,
                            ),
                            iconTextRow(
                              icon: Icons.access_time,
                              text: (data.createdAt ?? DateTime.now()).convertUtcToZone(timezone),
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurface,
                            ),
                            iconTextRow(
                              icon: Icons.location_pin,
                              text: data.address?.fullAddress ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurface,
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
                        ? (ActiveStatus.inactive.getLocalizedValue())
                        : (ActiveStatus.active.getLocalizedValue()),
                    style: context.textTheme.bodyMedium?.copyWith(
                      color: data.isActive == 1 ? context.colorScheme.error : StatusColor.of(context).success,
                    ),
                  ),
                ),
                if (showEditButton || showDeleteButton) const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    if (showEditButton)
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: onTapEdit,
                          child: Text(
                            l10n.edit,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                          ),
                        ),
                      ),
                    if (showDeleteButton && showEditButton)
                      SizedBox(
                        height: 48,
                        child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1)),
                      ),
                    if (showDeleteButton)
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: onTapDelete,
                          child: Text(
                            l10n.delete,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                          ),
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

Future<void> onDeleteSite(BuildContext context, {required VoidCallback onTap}) async {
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

Future<void> onActiveInActiveSite(BuildContext context, {required VoidCallback onTap, required bool isActive}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: isActive ? localizations.inactiveSite : localizations.activeSite,
        description: localizations.activeInactiveGuardDesc(
          isActive ? localizations.inActiveThisSite : localizations.activeThisSite,
        ),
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
                child: Text(isActive ? localizations.inActive : localizations.active),
              ),
            ),
          ],
        ),
      );
    },
  );
}
