import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payroll/payroll_history/logic/payroll_history_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payroll/payroll_history/logic/payroll_history_event.dart';

class PayrollHistoryView extends StatelessWidget {
  const PayrollHistoryView({super.key});

  @override
  Widget build(BuildContext context) {
    final localization = context.localizations;
    return BlocProvider(
      create: (_) => PayrollHistoryBloc(userRepository: RepositoryProvider.of(context)),
      child: Scaffold(appBar: CustomAppBar(title: localization.payrollHistory), body: const _PayrollHistoryView()),
    );
  }
}

class _PayrollHistoryView extends StatelessWidget {
  const _PayrollHistoryView();

  @override
  Widget build(BuildContext context) {
    final localization = context.localizations;
    final colorScheme = context.colorScheme;
    final mediaQueryPadding = context.mediaQueryPadding;

    bool showEmptyView = context.select<PayrollHistoryBloc, bool>(
      (value) => !value.state.loading && !value.state.hasData,
    );
    final list = context.select<PayrollHistoryBloc, List<PayrollHistoryModel>>((value) => value.state.data);
    final loading = context.select<PayrollHistoryBloc, bool>((value) => value.state.loading);

    if (showEmptyView) {
      return EmptyStateView<PayrollHistoryBloc>(
        onRetry: () => context.read<PayrollHistoryBloc>().add(const FetchPayrollHistoryList()),
        placeholder: EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.notifications, height: 200, fit: BoxFit.cover),
          title: localization.noDataFound,
        ),
      );
    }
    return SafeArea(
      child: Scrollbar(
        child: RefreshIndicator(
          displacement: mediaQueryPadding.top + Spacing.small,
          onRefresh: () {
            context.read<PayrollHistoryBloc>().add(const RefreshPayrollHistoryList());
            return Future.value();
          },
          child: LoadMoreListener(
            onScrollToEnd: () => context.read<PayrollHistoryBloc>().add(const LoadMorePayrollHistoryList()),

            child: CustomScrollView(
              slivers: [
                const SliverGap(Spacing.large),
                _SliverPayrollHistoryList(
                  itemCount: list.length,
                  itemBuilder: (context, index) {
                    return Card(
                      elevation: 1,
                      color: colorScheme.surfaceContainerHighest,
                      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
                      child: ListTile(
                        leading: SvgImageFromAsset.square(
                          SvgIcons.icnBank,
                          size: Spacing.large,
                          color: colorScheme.surfaceContainerHigh,
                        ),
                        onTap: () {},
                        title: Text(DateFormat.yMMMd().format(DateTime.now())),
                        trailing: const SvgImageFromAsset(SvgIcons.icnDownload),
                      ),
                    );
                  },
                ),
                SliverVisibility(
                  visible: loading,
                  sliver: SliverMainAxisGroup(
                    slivers: <Widget>[
                      if (list.isNotEmpty) const SliverGap(Spacing.normal),
                      _SliverPayrollHistoryList(
                        itemCount: 20,
                        itemBuilder: (context, index) => const _PayrollHistoryItemShimmer(),
                      ),
                    ],
                  ),
                ),
                SliverGap(mediaQueryPadding.bottom + Spacing.normal),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SliverPayrollHistoryList extends StatelessWidget {
  const _SliverPayrollHistoryList({required this.itemCount, required this.itemBuilder});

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

class _PayrollHistoryItemShimmer extends StatelessWidget {
  const _PayrollHistoryItemShimmer();

  @override
  Widget build(BuildContext context) {
    return const TransparentCard(
      shape: RoundedRectangleBorder(borderRadius: ShapeBorderRadius.small),
      child: ListTile(
        contentPadding: EdgeInsets.symmetric(horizontal: Spacing.normal),
        title: TextShimmer(width: 120),
        leading: IconShimmer(size: 35),
        trailing: IconShimmer(size: 38),
      ),
    );
  }
}
