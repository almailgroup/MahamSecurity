import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/services/network/response/notes.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

class MarkOrNoteShimmer extends StatelessWidget {
  const MarkOrNoteShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return CommonCard(
      child: Column(
        children: [
          const Padding(
            padding: EdgeInsetsDirectional.only(start: Spacing.medium, end: Spacing.medium, top: Spacing.medium),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                IconShimmer(size: 28),
                Gap(Spacing.small),
                Flexible(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(child: TextShimmer()),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 60),
                        ],
                      ),
                      Gap(Spacing.xSmall),
                      TextShimmer(width: 200),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const Gap(Spacing.small),
          const CommonDivider(paddingSize: Spacing.none),
          Row(
            children: [
              const Expanded(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Center(child: TextShimmer(width: 40)),
                ),
              ),
              SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
              const Expanded(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Center(child: TextShimmer(width: 50)),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class SliverNoteList extends StatelessWidget {
  const SliverNoteList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class MarkOrNoteContainer extends StatelessWidget {
  final NoteResponse data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapDelete;

  const MarkOrNoteContainer({super.key, required this.onTapEdit, required this.onTapDelete, required this.data});

  @override
  Widget build(BuildContext context) {
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final timezone = commonRepo.getCompanyTimeZone();

    return ConstrainedBox(
      constraints: LayoutConstraints.medium,
      child: CommonCard(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsetsDirectional.only(
                start: Spacing.medium,
                end: Spacing.medium,
                top: Spacing.medium,
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnNote),
                  const Gap(Spacing.small),
                  Flexible(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: DefaultTextStyle(
                                style:
                                    context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold) ??
                                    const TextStyle(fontWeight: FontWeight.bold),
                                child: ReadMoreText(
                                  data.title ?? '',
                                  trimMode: TrimMode.Line,
                                  trimLines: 2,
                                  trimCollapsedText: l10n.readMore,
                                  trimExpandedText: l10n.readLess,
                                  style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                  lessStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                                  moreStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                                ),
                              ),
                            ),
                            const Gap(Spacing.xSmall),
                            Text(
                              (data.date != null)
                                  ? DateFormat(
                                      'dd-MM-yyyy',
                                      commonRepo.getLanguageCode() ?? 'en',
                                    ).format(data.date!.toCompanyTimeZone(timezone))
                                  : '',
                              style: textTheme.bodySmall?.copyWith(color: colorScheme.onPrimaryContainer),
                            ),
                          ],
                        ),
                        const Gap(Spacing.xSmall),
                        ReadMoreText(
                          data.description ?? '',
                          trimMode: TrimMode.Line,
                          trimLines: 3,
                          trimCollapsedText: l10n.readMore,
                          trimExpandedText: l10n.readLess,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w500,
                            height: 1.2,
                            color: colorScheme.onPrimaryContainer,
                          ),
                          lessStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                          moreStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.small),
            const CommonDivider(paddingSize: Spacing.none),
            Row(
              children: [
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: onTapEdit,
                    child: Text(l10n.edit, style: textTheme.bodyMedium?.copyWith(color: colorScheme.primary)),
                  ),
                ),
                SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: onTapDelete,
                    child: Text(l10n.delete, style: textTheme.bodyMedium?.copyWith(color: colorScheme.error)),
                  ),
                ),
              ],
            ),
          ],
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
