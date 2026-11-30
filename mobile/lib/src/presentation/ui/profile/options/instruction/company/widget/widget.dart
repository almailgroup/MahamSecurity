import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';
import 'package:security_saas/src/utils/quill_read_more_view.dart';

Widget iconTextRow({required IconData icon, required String text, required Color color, required Color textColor}) {
  return Padding(
    padding: const EdgeInsets.only(top: Spacing.xSmall),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Icon(icon, size: Spacing.normal, color: color),
        const Gap(Spacing.small),
        Expanded(
          child: Text(text, style: TextStyle(color: textColor)),
        ),
      ],
    ),
  );
}

class SliverInstructionList extends StatelessWidget {
  const SliverInstructionList({super.key, required this.itemCount, required this.itemBuilder});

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
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class InstructionItemView extends StatelessWidget {
  const InstructionItemView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    this.showDeleteButton = true,
    this.showEditButton = true,
  });

  final InstructionResponse data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;
  final bool showDeleteButton;
  final bool showEditButton;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final textTheme = context.textTheme;
    bool isSiteActive = data.site?.isActive == ActiveStatus.active.value;
    final l10n = context.localizations;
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
                    const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnInstruction),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          DefaultTextStyle(
                            style:
                                context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold) ??
                                const TextStyle(fontWeight: FontWeight.bold),
                            child: ReadMoreText(
                              data.title ?? '',
                              trimMode: TrimMode.line,
                              trimLines: 2,
                              trimCollapsedText: l10n.readMore,
                              trimExpandedText: l10n.readLess,
                              style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                              lessStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                              moreStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                            ),
                          ),
                          const Gap(Spacing.small),
                          if (data.description?.isNotEmpty == true)
                            QuillReadMoreViewer(key: ValueKey(data.description), rawDescription: data.description!),
                          const CommonDivider(paddingSize: Spacing.xSmall),
                          iconTextRow(
                            icon: Icons.corporate_fare_outlined,
                            text: data.site?.name ?? '',
                            color: colorScheme.onPrimaryContainer,
                            textColor: colorScheme.onSurface,
                          ),
                          iconTextRow(
                            icon: Icons.phone,
                            text: data.site?.mobile ?? '',
                            color: colorScheme.onPrimaryContainer,
                            textColor: colorScheme.onSurface,
                          ),
                          iconTextRow(
                            icon: Icons.email,
                            text: data.site?.email ?? '',
                            color: colorScheme.onPrimaryContainer,
                            textColor: colorScheme.onSurface,
                          ),
                          iconTextRow(
                            icon: Icons.location_pin,
                            text: (data.site?.address?.fullAddress ?? '').toString(),
                            color: colorScheme.onPrimaryContainer,
                            textColor: colorScheme.onSurface,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              if (showDeleteButton || showEditButton) ...[
                const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    if (showEditButton && isSiteActive)
                      Expanded(
                        child: TextButton(
                          style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                          onPressed: onTapEdit,
                          child: Text(
                            l10n.edit,
                            style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onPrimaryContainer),
                          ),
                        ),
                      ),
                    if (showDeleteButton && showEditButton && isSiteActive)
                      CommonVerticalDivider(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5)),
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
            ],
          ),
        ),
      ),
    );
  }
}

class InstructionItemShimmer extends StatelessWidget {
  const InstructionItemShimmer({super.key});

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
                          TextShimmer(width: 120),
                          TextShimmer(width: 120),
                          CommonDivider(paddingSize: Spacing.xSmall),
                          TextShimmer(width: 140),
                          TextShimmer(width: 180),
                          TextShimmer(width: 160),
                          TextShimmer(width: 100),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                  CommonVerticalDivider(),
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

Future<void> onDeleteInstruction(BuildContext context, {required VoidCallback onTap}) async {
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

/// filter instruction dialog
Future<Map<String, String?>?> filterInstructionDialog({
  required BuildContext context,
  required List<String> siteList,
  required String? selectSite,
  VoidCallback? onClearFilter,
  bool showSiteFilter = true,
}) async {
  final l10n = context.localizations;
  String? tempSite = selectSite;

  return await showModalBottomSheet<Map<String, String?>>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.instructionList,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              if (ctx.mounted) {
                ctx.pop({'selectSite': tempSite});
              }
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (showSiteFilter)
                  InputFieldDecoration(
                    labelText: l10n.selectSite,
                    child: CustomDropDown(
                      dropDownPadding: false,
                      items: siteList,
                      value: tempSite,
                      noDataText: l10n.noSiteAvailable,
                      onChanged: (value) => setState(() => tempSite = value),
                      hintText: l10n.selectSite,
                    ),
                  ),
              ],
            ),
          );
        },
      );
    },
  );
}
