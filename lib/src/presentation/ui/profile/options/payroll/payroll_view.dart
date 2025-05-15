import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payroll/logic/payroll_bloc.dart';

class PayrollScreen extends StatelessWidget {
  const PayrollScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => PayrollBloc(), child: const _VisitorEntryView());
  }
}

class _VisitorEntryView extends StatelessWidget {
  const _VisitorEntryView();

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final textTheme = context.textTheme;
    final ThemeData(:colorScheme) = context.theme;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.payroll, showLeading: true, color: context.colorScheme.surface),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.only(left: Spacing.large, right: Spacing.large, top: Spacing.small),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ElevatedButton(
                onPressed: () {},
                style: ElevatedButtonPrimaryStyle(context),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    SvgImageFromAsset(SvgIcons.icnDownload, color: colorScheme.onPrimary),
                    const Gap(Spacing.small),
                    Text('Download Pay Slip', style: textTheme.titleMedium?.copyWith(color: colorScheme.onPrimary)),
                  ],
                ),
              ),
              const Gap(Spacing.small),
              ElevatedButton(
                style: ElevatedButtonSecondaryStyle(context, borderColor: colorScheme.primary),
                onPressed: () {},
                child: Text('View Payment History', style: textTheme.titleMedium?.copyWith(color: colorScheme.primary)),
              ),
            ],
          ),
        ),
      ),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerDocked,
      body: SafeArea(
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(
              child: TransparentCard(
                elevation: 2,
                color: colorScheme.surfaceContainer,
                margin: const EdgeInsets.symmetric(horizontal: Spacing.large),
                child: Padding(
                  padding: PaddingValue.large,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Container(
                            decoration: BoxDecoration(shape: BoxShape.circle, color: StatusColor.of(context).success),
                            height: Spacing.xMedium,
                            width: Spacing.xMedium,
                          ),
                          const Gap(Spacing.xSmall),
                          Text('Processed', style: textTheme.titleSmall),
                        ],
                      ),
                      Text('\$25,000', style: textTheme.headlineLarge),
                      Text('Net Pay', style: textTheme.titleSmall),
                      const Gap(Spacing.small),
                      Row(
                        children: [
                          const SvgImageFromAsset.square(SvgIcons.icnClock, size: Spacing.normal),
                          const Gap(Spacing.xSmall),
                          Text(DateFormat.MMMEd().format(DateTime.now())),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: TransparentCard(
                color: colorScheme.surfaceContainer,
                elevation: 2,
                margin: const EdgeInsets.only(left: Spacing.large, right: Spacing.large, top: Spacing.xLarge),
                child: Padding(
                  padding: PaddingValue.large,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Payment Breakdown', style: textTheme.titleLarge),
                      const Gap(Spacing.small),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Gross Pay', style: textTheme.titleSmall),
                          Text('\$24,000', style: textTheme.labelLarge),
                        ],
                      ),
                      const Gap(Spacing.xSmall),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Bonus', style: textTheme.titleSmall),
                          Text('\$1,000', style: textTheme.labelLarge),
                        ],
                      ),
                      Divider(height: Spacing.xxLarge, color: colorScheme.surfaceContainerHigh.applyOpacity(0.5)),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,

                        children: [
                          Text('Net Pay', style: textTheme.labelLarge),
                          Text('\$25,000', style: textTheme.labelLarge),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: TransparentCard(
                color: colorScheme.surfaceContainer,
                elevation: 2,
                margin: const EdgeInsets.only(left: Spacing.large, right: Spacing.large, top: Spacing.xLarge),

                child: Padding(
                  padding: PaddingValue.large,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Deductions', style: textTheme.titleLarge),
                      const Gap(Spacing.small),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Federal Tax', style: textTheme.titleSmall),
                          Text('\$420.20', style: textTheme.labelLarge),
                        ],
                      ),
                      const Gap(Spacing.xSmall),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('State Tax', style: textTheme.titleSmall),
                          Text('\$120.05', style: textTheme.labelLarge),
                        ],
                      ),
                      const Gap(Spacing.xSmall),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Medicare', style: textTheme.titleSmall),
                          Text('\$120.05', style: textTheme.labelLarge),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: TransparentCard(
                color: colorScheme.surfaceContainer,
                elevation: 2,
                margin: const EdgeInsets.only(left: Spacing.large, right: Spacing.large, top: Spacing.xLarge),

                child: Padding(
                  padding: PaddingValue.large,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Payment Information', style: textTheme.titleLarge),
                      const Gap(Spacing.small),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Salary Payment Mode', style: textTheme.titleSmall),
                          Text('Bank Transfer', style: textTheme.labelLarge),
                        ],
                      ),
                      const Gap(Spacing.xSmall),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Bank', style: textTheme.titleSmall),
                          Text('Bank of Baroda', style: textTheme.labelLarge),
                        ],
                      ),
                      const Gap(Spacing.xSmall),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Account Number', style: textTheme.titleSmall),
                          Text('56390100010637', style: textTheme.labelLarge),
                        ],
                      ),
                      const Gap(Spacing.xSmall),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('IFSC Code', style: textTheme.titleSmall),
                          Text('BARB0PASODA', style: textTheme.labelLarge),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: TransparentCard(
                color: colorScheme.surfaceContainer,
                elevation: 2,
                margin: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xLarge),

                child: Padding(
                  padding: PaddingValue.large,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Payroll summary', style: textTheme.titleLarge),
                      const Gap(Spacing.small),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Last Processed Cycle', style: textTheme.titleSmall),
                          Text('Apr 2025 (01 Apr - 30 Apr)', style: textTheme.labelLarge),
                        ],
                      ),
                      const Gap(Spacing.xSmall),

                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Working Days', style: textTheme.titleSmall),
                          Text('22', style: textTheme.labelLarge),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
