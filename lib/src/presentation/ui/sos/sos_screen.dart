import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_event.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/sos_bloc.dart';
import 'logic/sos_state.dart';

class SosScreen extends StatelessWidget {
  const SosScreen({super.key});

  void _onStatusChanged(BuildContext context, SosState state) {
    if (state.fetchCurrentLocationStatus case ProgressStatusSuccess<bool>()) {
      context.read<SosBloc>().add(SendSos());
    } else if (state.fetchCurrentLocationStatus case ProgressStatusFailed()) {
      showErrorMessage(
        context: context,
        content: (state.fetchCurrentLocationStatus as ProgressStatusFailed).error.toString(),
      );
      context.read<SosBloc>().add(StopSos());
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => SosBloc(
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: BlocListener<SosBloc, SosState>(
        listenWhen: (previous, current) => previous.fetchCurrentLocationStatus != current.fetchCurrentLocationStatus,
        listener: _onStatusChanged,
        child: const _SosScreen(),
      ),
    );
  }
}

class _SosScreen extends StatefulWidget {
  const _SosScreen();

  @override
  State<_SosScreen> createState() => _SosScreenState();
}

class _SosScreenState extends State<_SosScreen> {
  late final TextEditingController _emergencyController;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _emergencyController = TextEditingController();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _onStatusChanged(BuildContext context, SosState state) {
    _timer?.cancel();
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).sosAlertDesc);
    } else if (state.status case ProgressStatusProcessing()) {
      _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
        if (timer.tick == 5) {
          _timer?.cancel();
          context.read<SosBloc>().add(FetchCurrentLocation());
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return BlocListener<SosBloc, SosState>(
      listenWhen: (previous, current) => previous.status != current.status,
      listener: _onStatusChanged,
      child: Scaffold(
        appBar: CustomAppBar(
          title: l10n.emergency,
          action: [
            FloatingTooltip(
              message: l10n.sosInfoDesc,
              child: const Padding(padding: EdgeInsets.only(right: Spacing.large), child: SvgIcon(SvgIcons.icnInfo)),
            ),
          ],
        ),
        body: SingleChildScrollView(
          padding: PaddingValue.large,
          child: BlocSelector<SosBloc, SosState, bool>(
            selector: (state) => state.isSos,
            builder: (context, isSos) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  if (isSos) ...[
                    InkWell(
                      onTap: () => context.read<SosBloc>().add(StopSos()),
                      child: LottieBuilder.asset(
                        LottieFiles.sos,
                        fit: BoxFit.contain,
                        repeat: true,
                        height: 300,
                        alignment: Alignment.center,
                        width: context.width,
                      ),
                    ),
                    const Gap(Spacing.large),
                    Text(AppLocalizations.of(context).notePleaseTapOnSosButtonToCancelEmergencyAlert),
                    // ElevatedButton(
                    //   onPressed: () => context.read<SosBloc>().add(StopSos()),
                    //   style: ElevatedButtonSecondaryStyle(context, expanded: false),
                    //   child: Text(l10n.cancel),
                    // ),
                    const Gap(Spacing.xxxLarge),
                  ] else ...[
                    const Gap(Spacing.xxxLarge + Spacing.medium),
                    InkWell(
                      onTap: () {
                        if (_emergencyController.text.isNotEmpty) {
                          context.read<SosBloc>().add(StartSos());
                        } else {
                          showErrorMessage(context: context, content: l10n.pleaseEnterEmergencyNote);
                        }
                      },
                      child: Container(
                        alignment: Alignment.center,
                        decoration: BoxDecoration(shape: BoxShape.circle, color: context.colorScheme.error),
                        height: 200,
                        width: 200,
                        child: Text(
                          l10n.sosLabel,
                          style: context.textTheme.displayLarge?.copyWith(
                            fontSize: 56,
                            color: context.colorScheme.onPrimary,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ),
                    const Gap(Spacing.xxxLarge),
                  ],
                  InputFieldDecoration(
                    labelText: l10n.emergencyNote,
                    child: BlocSelector<SosBloc, SosState, ExtraInput>(
                      selector: (state) => state.message,
                      builder: (context, message) {
                        return CommonTextField(
                          controller: _emergencyController,
                          hintText: l10n.pleaseEnterEmergencyNote,
                          onChanged: (value) => context.read<SosBloc>().add(OnMessageChange(value)),
                          errorText: message.getErrorMessage(context),
                          maxLines: 5,
                          textInputAction: TextInputAction.done,
                        );
                      },
                    ),
                  ),
                  const Gap(Spacing.xxxLarge),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
