import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/add_holiday/logic/add_holiday_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/add_holiday/logic/add_holiday_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/add_holiday/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddHolidayView extends StatelessWidget {
  final HolidayResponseData? args;

  const AddHolidayView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AddHolidayState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).holidaySuccess);
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => AddHolidayCubit(
            args: args,
            companyRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: BlocListener<AddHolidayCubit, AddHolidayState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _AddHolidayView(),
      ),
    );
  }
}

class _AddHolidayView extends StatefulWidget {
  const _AddHolidayView();

  @override
  State<_AddHolidayView> createState() => _AddHolidayViewState();
}

class _AddHolidayViewState extends State<_AddHolidayView> {
  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AddHolidayCubit, AddHolidayState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed:
                  !isValid
                      ? null
                      : () async {
                        await context.read<AddHolidayCubit>().addHoliday();
                      },
              child: Text(localizations.continueLabel, style: TextStyle(color: context.colorScheme.onPrimary)),
            );
          },
        ),
      ),
      appBar: CustomAppBar(title: localizations.addHoliday),

      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: ConstrainedBox(
                      constraints: LayoutConstraints.forms,
                      child: BlocBuilder<AddHolidayCubit, AddHolidayState>(
                        builder: (context, state) {
                          return Form(child: AddHolidayForm(args: state.args ?? const HolidayResponseData()));
                        },
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
