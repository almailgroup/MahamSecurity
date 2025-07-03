import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';

class CompanyVisitorItemView extends StatelessWidget {
  const CompanyVisitorItemView({
    super.key,
    required this.data,
    this.showDeleteButton = true,
    required this.onTapDelete,
  });

  final VisitorData data;
  final bool showDeleteButton;
  final VoidCallback onTapDelete;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final localizations = context.localizations;
    final purpose = VisitOfPurpose.values.firstWhereOrNull((element) => element.type == data.purpose)?.value ?? '';
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
          child: CommonCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Gap(Spacing.xSmall),

                /// Visitor
                Padding(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.normal,
                    end: Spacing.normal,
                    top: Spacing.normal,
                    bottom: Spacing.medium,
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CircleAvatar(
                        radius: 20,
                        backgroundColor: colorScheme.primary,
                        child: SvgImageFromAsset.square(SvgIcons.visitor, size: 24, color: colorScheme.surface),
                      ),
                      const SizedBox(width: Spacing.normal),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(data.name ?? '', style: context.textTheme.titleMedium),
                            CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                            VisitorRow(title: localizations.mobile, subTitle: data.mobile ?? ''),
                            VisitorRow(
                              title: '${localizations.checkin}:',
                              subTitle: data.checkIn?.toLocalString('yyyy-MM-dd') ?? '',
                            ),
                            if (data.checkOut != null)
                              VisitorRow(
                                title: '${localizations.checkout}:',
                                subTitle: data.checkOut?.toLocalString('yyyy-MM-dd') ?? '',
                              ),
                            VisitorRow(title: localizations.vehicleNo, subTitle: data.vehicleNo ?? ''),
                            VisitorRow(title: localizations.purpose, subTitle: purpose),
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Flexible(
                                  child: Text(
                                    '${localizations.notes}:',
                                    style: context.textTheme.bodyMedium?.copyWith(
                                      color: context.colorScheme.outline.applyOpacity(0.5),
                                    ),
                                  ),
                                ),
                                const Gap(Spacing.small),
                                Expanded(
                                  flex: 2,
                                  child: ReadMoreText(
                                    data.notes ?? '',
                                    trimMode: TrimMode.Line,
                                    trimLines: 2,
                                    trimCollapsedText: localizations.readMore,
                                    trimExpandedText: localizations.readLess,
                                    style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                    lessStyle: context.textTheme.bodyMedium?.copyWith(
                                      color: context.colorScheme.primary,
                                    ),
                                    moreStyle: context.textTheme.bodyMedium?.copyWith(
                                      color: context.colorScheme.primary,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),

                /// Guard
                CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(localizations.guardDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                      iconTextRow(
                        icon: Icons.person,
                        text: data.guard?.name ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.phone,
                        text: data.guard?.mobile ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.email,
                        text: data.guard?.email ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                    ],
                  ),
                ),
                CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),

                ///Site
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(localizations.siteDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                      iconTextRow(
                        icon: Icons.place,
                        text: data.site?.name ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.phone,
                        text: data.site?.mobile ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.email,
                        text: data.site?.email ?? '',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                    ],
                  ),
                ),
                if (showDeleteButton) ...[
                  /// Delete Button
                  CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                  Row(
                    children: [
                      Expanded(
                        child: TextButton(
                          style: ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.red.applyOpacity(0.2))),
                          onPressed: onTapDelete,
                          child: Text(
                            localizations.delete,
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

class CompanyVisitorItemShimmer extends StatelessWidget {
  const CompanyVisitorItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Gap(Spacing.xSmall),

              /// Visitor Section Shimmer
              Padding(
                padding: const EdgeInsetsDirectional.only(
                  start: Spacing.normal,
                  end: Spacing.normal,
                  top: Spacing.normal,
                  bottom: Spacing.medium,
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const IconShimmer(size: 40), // CircleAvatar shimmer
                    const SizedBox(width: Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const TextShimmer(width: 140), // Visitor name
                          CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                          const _VisitorRowShimmer(), // Mobile
                          const _VisitorRowShimmer(), // Check-in
                          const _VisitorRowShimmer(), // Check-out
                          const _VisitorRowShimmer(), // Vehicle no
                          const _VisitorRowShimmer(), // Purpose
                          // Notes section
                          const Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Flexible(child: TextShimmer(width: 60)), // "Notes" label
                              Gap(Spacing.small),
                              Expanded(
                                flex: 2,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    TextShimmer(width: double.infinity), // Notes line 1
                                    Gap(Spacing.xSmall),
                                    TextShimmer(width: 120), // Notes line 2
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              /// Guard Section Shimmer
              CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 90), // "Guard Details"
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Guard name
                    _IconTextRowShimmer(), // Guard mobile
                    _IconTextRowShimmer(), // Guard email
                  ],
                ),
              ),

              /// Site Section Shimmer
              CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xMedium),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextShimmer(width: 80), // "Site Details"
                    Gap(Spacing.small),
                    _IconTextRowShimmer(), // Site name
                    _IconTextRowShimmer(), // Site mobile
                    _IconTextRowShimmer(), // Site email
                  ],
                ),
              ),

              /// Delete Button Shimmer
              CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
              const Row(
                children: [
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: Spacing.small),
                      child: Center(child: TextShimmer(width: 60)), // "Delete" button
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Helper widget for visitor row shimmer (label + value)
class _VisitorRowShimmer extends StatelessWidget {
  const _VisitorRowShimmer();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.only(bottom: Spacing.xSmall),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Flexible(child: TextShimmer(width: 70)), // Label
          Gap(Spacing.small),
          Expanded(
            flex: 2,
            child: TextShimmer(width: 120), // Value
          ),
        ],
      ),
    );
  }
}

/// Helper widget for icon + text row shimmer
class _IconTextRowShimmer extends StatelessWidget {
  const _IconTextRowShimmer();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.only(bottom: Spacing.xSmall),
      child: Row(
        children: [
          IconShimmer(size: 20), // Icon shimmer
          Gap(Spacing.small),
          TextShimmer(width: 150), // Text shimmer
        ],
      ),
    );
  }
}
