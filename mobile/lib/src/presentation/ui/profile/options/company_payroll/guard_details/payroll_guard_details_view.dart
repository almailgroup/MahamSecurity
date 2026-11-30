import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/guard_details/logic/payroll_guard_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/guard_details/logic/payroll_guard_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/guard_details/widgets/widgets.dart';

class PayrollGuardDetailsView extends StatelessWidget {
  const PayrollGuardDetailsView({super.key, required this.guardId});

  final String guardId;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => PayrollGuardDetailsCubit(userRepository: RepositoryProvider.of(context), guardId: guardId),
      child: const _PayrollGuardDetailsBody(),
    );
  }
}

class _PayrollGuardDetailsBody extends StatelessWidget {
  const _PayrollGuardDetailsBody();

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.payrollHistory),
      body: SafeArea(
        child: BlocBuilder<PayrollGuardDetailsCubit, PayrollGuardDetailsState>(
          builder: (context, state) {
            if (state.loading && state.history.isEmpty) {
              return const SingleChildScrollView(
                padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.normal),
                child: PayrollGuardDetailsShimmer(),
              );
            }

            return RefreshIndicator(
              onRefresh: () => context.read<PayrollGuardDetailsCubit>().fetchPayrollHistory(),
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.normal),
                children: [
                  Center(
                    child: ConstrainedBox(
                      constraints: LayoutConstraints.medium,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          PayrollGuardHeaderCard(guardDetails: state.guardDetails),
                          const Gap(Spacing.large),
                          if (state.history.isEmpty)
                            EmptyDataView(
                              icon: LottieBuilder.asset(LottieFiles.emptyView, height: 180, fit: BoxFit.cover),
                              title: localizations.noDataFound,
                            )
                          else
                            SalaryRevisionTimeline(history: state.history),
                          Gap(context.mediaQueryPadding.bottom + Spacing.normal),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}
