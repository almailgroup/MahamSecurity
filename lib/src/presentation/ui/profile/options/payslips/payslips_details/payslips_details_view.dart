import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/slips_details_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/logic/payslips_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/widgets/widgets.dart';

import 'logic/payslips_details_bloc.dart';
import 'logic/payslips_details_event.dart';

class PayslipsDetailsView extends StatelessWidget {
  final PaySlipsDetailsArgs? args;

  const PayslipsDetailsView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => PayslipsDetailsBloc(
            userRepository: RepositoryProvider.of(context),
            args: args,
            localStorageService: DependencyHelper.instance.get(),
            appEnvironment: DependencyHelper.instance.get(),
          )
            ..add(const GetOneSalaryEvent()),
      child: const _PayslipsDetailsView(),
    );
  }
}

class _PayslipsDetailsView extends StatefulWidget {
  const _PayslipsDetailsView();

  @override
  State<_PayslipsDetailsView> createState() => _PayslipsDetailsViewState();
}

class _PayslipsDetailsViewState extends State<_PayslipsDetailsView> {
  @override
  Widget build(BuildContext context) {
    {
      return Scaffold(
        appBar: CustomAppBar(
          title: AppLocalizations.of(context).payslip,
          action: [
            BlocSelector<PayslipsDetailsBloc, PayslipsDetailsState, ({bool? isDownloading, SlipsDetailsData? data})>(
              selector: (state) => (isDownloading: state.isDownloading, data: state.slipsDetailsData),
              builder: (context, state) {
                if (state.data?.month == null) {
                  return const SizedBox.shrink();
                } else {
                  if (state.isDownloading ?? false) {
                    return Padding(
                      padding: const EdgeInsets.only(right: Spacing.large),
                      child: SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(color: context.colorScheme.primary),
                      ),
                    );
                  } else {
                    return IconButton(
                      icon: const SvgImageFromAsset(SvgIcons.icnDownload),
                      onPressed: () {
                        storagePermission(context, () {
                          context.read<PayslipsDetailsBloc>().add(
                            DownloadPaySlipDetailEvent(
                              onTapFailed: () => showErrorMessage(context: context, content: AppLocalizations.of(context).downloadFailed),
                              onTapSuccess:
                                  () =>
                                  showSuccessMessage(
                                    context: context,
                                    content: AppLocalizations.of(context).transactionInvoiceDownloaded,
                                  ),
                            ),
                          );
                        });
                      },
                    );
                  }
                }
              },
            ),

          ],
        ),
        body: SafeArea(
          child: BlocBuilder<PayslipsDetailsBloc, PayslipsDetailsState>(
            builder: (context, state) {
              return const SingleChildScrollView(
                padding: PaddingValue.large,
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [ReleaseSalaryContain()]),
              );
            },
          ),
        ),
      );
    }
  }
}
