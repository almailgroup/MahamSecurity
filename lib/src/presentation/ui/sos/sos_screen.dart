import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_event.dart';
import 'package:security_saas/src/presentation/ui/sos/widgets/widgets.dart';
import 'logic/sos_bloc.dart';
import 'logic/sos_state.dart';

class SosScreen extends StatelessWidget {
  const SosScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => SosBloc(), child: const _SosScreen());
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

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Scaffold(
      appBar: const CustomAppBar(
        title: 'Emergency',
        action: [
          FloatingTooltip(
            message:
                'Press SOS Button in case of an EMERGENCY. On pressing button an sos message along with the link of your CURRENT LOCATION on google map will be sent as a SMS and notification.',
            child: Padding(padding: EdgeInsets.only(right: Spacing.large), child: SvgIcon(SvgIcons.icnInfo)),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(12),
        child: BlocBuilder<SosBloc, SosState>(
          builder: (context, state) {
            /// If the alarm is running, show countdown + Lottie;
            /// otherwise show a big red “SOS” circle.
            if (state.isRunning) {
              final remaining = state.remainingSeconds;
              /// Format as MM:SS
              final minutes = (remaining ~/ 60).toString().padLeft(2, '0');
              final seconds = (remaining % 60).toString().padLeft(2, '0');
              return Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  LottieBuilder.asset(
                    LottieFiles.sos,
                    fit: BoxFit.contain,
                    repeat: true,
                    height: 300,
                    alignment: Alignment.center,
                    width: context.width,
                  ),
                  const Gap(Spacing.large),
                  ElevatedButton(
                    onPressed: () {
                      _timer?.cancel();
                      // context.read<SosBloc>().add(IsSos(false));
                    },
                    style: ElevatedButtonSecondaryStyle(context, expanded: false),
                    child: Text(l10n.cancel),
                  ),
                  const Gap(Spacing.xxxLarge),
                ]/* else ...[
                  const Gap(Spacing.medium),
                  Text(
                    '⏱ Remaining: $minutes:$seconds',
                    style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                  const Gap(Spacing.xxxLarge),
                  CommonTextField(
                    maxLines: 5,
                    textInputAction: TextInputAction.done,
                    controller: _emergencyController,
                    inputFieldLabel: 'Emergency Note',
                    hintText: 'Please enter emergency note',
                  ),
                  const Gap(Spacing.xxxLarge),
                ],*/
              );
            } else {
              /// Idle: show the static red “SOS” circle
              return  Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  const Gap(Spacing.xxxLarge + Spacing.medium),
                  InkWell(
                    onTap: () {
                      // context.read<SosBloc>().add(IsSos(true));
                      _timer?.cancel();
                      _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
                        if (timer.tick == 10) {
                          _timer?.cancel();
                          // context.read<SosBloc>().add(IsSos(false));
                          showSuccessMessage(context: context, content: 'SOS alert sent successfully.');
                        }
                      });
                    },
                    child: Container(
                      alignment: Alignment.center,
                      decoration: BoxDecoration(shape: BoxShape.circle, color: Theme.of(context).colorScheme.error,
                      ),height: 200,
                      width: 200,
                      child: Text(
                        'SOS',
                        style: Theme.of(context).textTheme.displayLarge?.copyWith(
                          fontSize: 56,
                          color: Theme.of(context).colorScheme.onError,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ),
                  const Gap(Spacing.xxxLarge),
                  CommonTextField(
                    maxLines: 5,
                    textInputAction: TextInputAction.done,
                    controller: _emergencyController,
                    inputFieldLabel: 'Emergency Note',
                    hintText: 'Please enter emergency note',
                  ),
                  const Gap(Spacing.xxxLarge),
                ],
              );
            }
          },
        ),
      ),
      bottomNavigationBar:  BottomButtonView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Note: By sending an SOS alert, your live location will be shared with the emergency contacts immediately.',
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
            ),
            const Gap(Spacing.normal),
            BlocSelector<SosBloc, SosState, bool>(
              selector: (state) => state.isRunning,
              builder: (context, isRunning) {
                return ElevatedButton(
                  onPressed: () {
                    if (!isRunning) {
                      /// 1) Confirm with the user
                      sosDialog(
                        context,
                            () {
                          /// 2) If confirmed, dispatch ShakeDetected to start alarm
                          context.read<SosBloc>().add(const ShakeDetected());
                          Navigator.of(context).pop();
                          showSuccessMessage(
                            context: context,
                            content: 'SOS alert started.',
                          );
                        },
                      );
                    } else {
                      /// If already running → stop early
                      context.read<SosBloc>().add(const ManualStop());
                      showSuccessMessage(
                        context: context,
                        content: 'SOS alert stopped.',
                      );
                    }
                  },
                  style: ElevatedButtonPrimaryStyle(context, buttonColor: context.colorScheme.error),
                  child: Text(isRunning ? 'Stop SOS' : 'Send SOS'),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}
