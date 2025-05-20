import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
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
    return BlocProvider(create: (_) => PayrollBloc(), child: const _PayrollView());
  }
}

class _PayrollView extends StatelessWidget {
  const _PayrollView();

  @override
  Widget build(BuildContext context) {
    final localization = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(
        title: localization.payroll,
        action: [
          IconButton(
            onPressed: () => context.push('/home/profile/payroll/payroll-history'),
            icon: const SvgImageFromAsset(SvgIcons.icnInfo),
          ),
          const Gap(Spacing.small),
        ],
      ),
      bottomNavigationBar: _buildBottomActions(context),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerDocked,
      body: SafeArea(
        child: Scrollbar(
          child: CustomScrollView(
            slivers: [
              _commonGap(),
              _buildNetPayCard(context),
              _commonGap(),
              _buildPaymentBreakdownCard(context),
              _commonGap(),

              _buildDeductionsCard(context),
              _commonGap(),

              _buildPaymentInfoCard(context),
              _commonGap(),

              _buildSummaryCard(context),
              _commonGap(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _commonGap() {
    return const SliverGap(Spacing.large);
  }

  Widget _buildBottomActions(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final localization = context.localizations;

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: Spacing.large).copyWith(top: Spacing.small),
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
                  Text(
                    localization.downloadPaySlip,
                    style: textTheme.titleMedium?.copyWith(color: colorScheme.onPrimary),
                  ),
                ],
              ),
            ),
            // const Gap(Spacing.small),
            // ElevatedButton(
            //   onPressed: () => context.push('/home/profile/payroll/payroll-history'),
            //   style: ElevatedButtonSecondaryStyle(context, borderColor: colorScheme.primary),
            //   child: Text(
            //     localization.viewPaymentHistory,
            //     style: textTheme.titleMedium?.copyWith(color: colorScheme.primary),
            //   ),
            // ),
          ],
        ),
      ),
    );
  }

  Widget _buildNetPayCard(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;

    return SliverToBoxAdapter(
      child: TransparentCard(
        elevation: 1,
        color: colorScheme.surfaceContainerHighest,
        margin: const EdgeInsets.symmetric(horizontal: Spacing.large),
        shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
        child: Padding(
          padding: PaddingValue.large,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  CircleAvatar(radius: Spacing.xMedium / 2, backgroundColor: StatusColor.of(context).success),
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
    );
  }

  Widget _buildPaymentBreakdownCard(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;

    return SliverToBoxAdapter(
      child: TransparentCard(
        shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),

        elevation: 1,
        color: colorScheme.surfaceContainerHighest,
        margin: const EdgeInsets.only(left: Spacing.large, right: Spacing.large),
        child: Padding(
          padding: PaddingValue.large,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Payment Breakdown', style: textTheme.titleLarge),
              const Gap(Spacing.small),
              _labelRow(context, 'Gross Pay', '\$24,000'),
              _labelRow(context, 'Bonus', '\$1,000'),
              Divider(height: Spacing.xxLarge, color: colorScheme.surfaceContainerHigh.applyOpacity(0.5)),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(child: Text('Net Pay', style: textTheme.labelLarge)),
                  Flexible(child: Text('\$25,000', style: textTheme.labelLarge)),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDeductionsCard(BuildContext context) {
    return SliverToBoxAdapter(
      child: _buildInfoCard(
        context,
        title: 'Deductions',
        entries: [('Federal Tax', '\$420.20'), ('State Tax', '\$120.05'), ('Medicare', '\$120.05')],
      ),
    );
  }

  Widget _buildPaymentInfoCard(BuildContext context) {
    return SliverToBoxAdapter(
      child: _buildInfoCard(
        context,
        title: 'Payment Information',
        entries: [
          ('Salary Payment Mode', 'Bank Transfer'),
          ('Bank', 'Bank of Baroda'),
          ('Account Number', '56390100010637'),
          ('IFSC Code', 'BARB0PASODA'),
        ],
      ),
    );
  }

  Widget _buildSummaryCard(BuildContext context) {
    return SliverToBoxAdapter(
      child: _buildInfoCard(
        context,
        title: 'Payroll summary',
        entries: [('Last Processed Cycle', (DateFormat.yMMMMd().format(DateTime.now()))), ('Working Days', '22')],
      ),
    );
  }

  Widget _buildInfoCard(BuildContext context, {required String title, required List<(String, String)> entries}) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;

    return TransparentCard(
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
      elevation: 1,
      color: colorScheme.surfaceContainerHighest,
      margin: const EdgeInsets.only(left: Spacing.large, right: Spacing.large),
      child: Padding(
        padding: PaddingValue.large,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: textTheme.titleLarge),
            const Gap(Spacing.small),
            ...entries.map((e) => _labelRow(context, e.$1, e.$2)),
          ],
        ),
      ),
    );
  }

  Widget _labelRow(BuildContext context, String label, String value) {
    final theme = context.textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.xSmall),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        // crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: Text(label, style: theme.titleSmall)),
          Flexible(child: Text(value, style: theme.labelLarge)),
        ],
      ),
    );
  }
}
