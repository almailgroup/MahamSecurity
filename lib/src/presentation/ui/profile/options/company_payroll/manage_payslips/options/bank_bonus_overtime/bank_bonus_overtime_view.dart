import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/bank_bonus_overtime.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/logic/bank_bonus_overtime_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/bank_bonus_overtime_bloc.dart';

class BankBonusOvertimeListScreen extends StatelessWidget {
  final BankBonusOvertimeArgs? args;

  const BankBonusOvertimeListScreen({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => BankBonusOvertimeListBloc(
        const BankBonusOvertimeListState(),
        args: args,
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: _BankBonusOvertimeListScreen(args: args),
    );
  }
}

class _BankBonusOvertimeListScreen extends StatefulWidget {
  final BankBonusOvertimeArgs? args;

  const _BankBonusOvertimeListScreen({this.args});

  @override
  State<_BankBonusOvertimeListScreen> createState() => _BankBonusOvertimeListScreenState();
}

class _BankBonusOvertimeListScreenState extends State<_BankBonusOvertimeListScreen> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<BankBonusOvertimeListBloc, List<BankBonusOvertimeResponse>>(
      (value) => value.state.data,
    );
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final state = context.read<BankBonusOvertimeListBloc>().state;

    return Scaffold(
      appBar: CustomAppBar(
        title: widget.args?.id == DetailsType.bankDetails.label
            ? localizations.bankDetails
            : localizations.bonusAndOvertimeTitle,
      ),
      body: (list.isEmpty || state.loading)
          ? SafeArea(
              child: EmptyStateView<BankBonusOvertimeListBloc>(
                loadingWidget: ListView.separated(
                  padding: PaddingValue.large,
                  itemCount: 20,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) =>
                      BankBonusOvertimeShimmer(showBankDetails: widget.args?.id == DetailsType.bankDetails.label),
                  separatorBuilder: (context, index) {
                    return const Gap(Spacing.large);
                  },
                ),
                onRetry: () => context.read<BankBonusOvertimeListBloc>().add(const FetchPaginationList()),
                placeholder: EmptyDataView(
                  icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                  title: widget.args?.id == DetailsType.bankDetails.label
                      ? localizations.noBankDetails
                      : localizations.noBonusDetails,
                  description: localizations.noBankBonusDetailsDesc,
                ),
              ),
            )
          : SafeArea(
              top: false,
              child: Scrollbar(
                child: RefreshIndicator(
                  displacement: mediaQueryPadding.top + Spacing.small,
                  onRefresh: () {
                    context.read<BankBonusOvertimeListBloc>().add(const RefreshPaginationList());
                    return Future.value();
                  },
                  child: LoadMoreListener(
                    onScrollToEnd: () => context.read<BankBonusOvertimeListBloc>().add(const LoadMorePaginationList()),
                    child: CustomScrollView(
                      slivers: [
                        SliverBankBonusOvertimeList(
                          itemCount: list.length,
                          itemBuilder: (context, index) => BankBonusOvertimeItemView(
                            data: list[index],
                            showBankDetails: widget.args?.id == DetailsType.bankDetails.label,
                          ),
                        ),
                        Builder(
                          builder: (context) {
                            final loading = context.select<BankBonusOvertimeListBloc, bool>(
                              (value) => value.state.loading,
                            );
                            final reachAtEnd = context.select<BankBonusOvertimeListBloc, bool>(
                              (value) => value.state.reachAtEnd,
                            );

                            final showLoaderMore = loading && !reachAtEnd && list.isNotEmpty;

                            return SliverVisibility(
                              visible: showLoaderMore,
                              sliver: const SliverMainAxisGroup(
                                slivers: [
                                  SliverPadding(
                                    padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                    sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                ),
              ),
            ),
    );
  }
}
