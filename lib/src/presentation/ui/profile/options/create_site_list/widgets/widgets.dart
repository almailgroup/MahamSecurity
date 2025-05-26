import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/widgets/widgets.dart';

class SiteItemShimmer extends StatelessWidget {
  const SiteItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const TransparentCard(shape: BorderRadius.all(RadiusValues.medium),
          margin: EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
          child: ListTile(
            leading: IconShimmer(),
            contentPadding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
            titleAlignment: ListTileTitleAlignment.titleHeight,
            title: TextShimmer(),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextShimmer(width: 100),
                Gap(Spacing.xSmall),
                TextShimmer(width: 140),
                Gap(Spacing.xSmall),
                TextShimmer(width: 120),
              ],
            ),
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

class SiteList extends StatelessWidget {
  const SiteList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      bottom: false,
      child: ListView.separated(padding: const EdgeInsetsDirectional.only(top: Spacing.large),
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
  });

  final SiteData data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapActiveInactive;
  final VoidCallback onTapDelete;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;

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
                      CircleAvatar(
                        radius: 30,
                        backgroundColor: Colors.blueAccent,
                        child: SvgImageFromAsset.square(SvgIcons.icnHome, size: 24, color: colorScheme.surface),
                      ),
                      const SizedBox(width: 16),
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
                                            data.isActive == 1
                                                ? StatusColor.of(context).success
                                                : context.colorScheme.error,
                                      ),
                                    ),
                                    const Gap(Spacing.xSmall),
                                    Text(
                                      data.isActive == 1 ? 'Active' : 'Inactive',
                                      style: context.textTheme.bodyMedium?.copyWith(
                                        color:
                                            data.isActive == 1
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
                              textColor: colorScheme.onSurfaceVariant,
                            ),
                            iconTextRow(
                              icon: Icons.email,
                              text: data.email ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                            ),
                            iconTextRow(
                              icon: Icons.access_time,
                              text: data.createdAt?.toLocalString() ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                            ),
                            iconTextRow(
                              icon: Icons.location_pin,
                              text: data.address?.fullAddress ?? '',
                              color: colorScheme.primary,
                              textColor: colorScheme.onSurfaceVariant,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const CommonDivider(paddingSize: Spacing.none),
                TextButton(
                  style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                  onPressed: onTapActiveInactive,
                  child: Text(
                    data.isActive == 1 ? 'InActive' : 'Active',
                    style: context.textTheme.bodyMedium?.copyWith(
                      color: data.isActive == 1 ? context.colorScheme.error : StatusColor.of(context).success,
                    ),
                  ),
                ),
                const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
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
                    const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed:
                            /*data.isActive == 1
                                ?*/
                            onTapDelete,
                        /*: () {
                                  showErrorMessage(context: context, content: 'Please active site to delete.');
                                }*/
                        child: Text(
                          AppLocalizations.of(context).delete,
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

Future<void> onDeleteMarkOrNote(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteMarkOrNote,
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

Future<void> onEditMarkOrNote(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: 'Edit',
        description: 'Are you sure want to edit?',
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
                child: const Text('Edit'),
              ),
            ),
          ],
        ),
      );
    },
  );
}
