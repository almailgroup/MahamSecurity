import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/sos/widgets/widgets.dart';
import 'logic/sos_bloc.dart';
import 'logic/sos_event.dart';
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

  @override
  void initState() {
    super.initState();
    _emergencyController = TextEditingController();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: Column(
          children: [
            Text(
              'Note: By sending an SOS alert, your live location will be shared with the emergency contacts immediately.',
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
            ),
            const Gap(Spacing.normal),
            BlocSelector<SosBloc, SosState, bool>(
              selector: (state) => state.isSos,
              builder: (context, isSos) {
                return ElevatedButton(
                  onPressed: () {
                    sosDialog(context, () {
                      context.read<SosBloc>().add(IsSos(true));
                      context.pop();
                      showSuccessMessage(context: context, content: 'SOS alert sent successfully.');
                    });
                  },
                  style: ElevatedButtonPrimaryStyle(context, buttonColor: context.colorScheme.error),
                  child: const Text('Send SOS'),
                );
              },
            ),
          ],
        ),
      ),
      appBar: const CustomAppBar(title: 'Emergency'),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: BlocSelector<SosBloc, SosState, bool>(
          selector: (state) => state.isSos,
          builder: (context, isSos) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                if (isSos) ...[
                  LottieBuilder.asset(
                    LottieFiles.sos,
                    fit: BoxFit.contain,
                    repeat: true,
                    height: 300,
                    alignment: Alignment.center,
                    width: context.width,
                  ),
                ] else ...[
                  const Gap(Spacing.xxxLarge + Spacing.medium),
                  Container(
                    alignment: Alignment.center,
                    decoration: BoxDecoration(shape: BoxShape.circle, color: context.colorScheme.error),
                    height: 200,
                    width: 200,
                    child: Text(
                      'SOS',
                      style: context.textTheme.displayLarge?.copyWith(
                        fontSize: 56,
                        color: context.colorScheme.onPrimary,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                  const Gap(Spacing.xxxLarge),
                ],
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
          },
        ),
      ),
    );
  }
}
