import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/sos/widgets/widgets.dart';
import 'logic/sos_bloc.dart';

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
              'Note : By sending an SOS alert, your live location will be shared with the emergency contacts immediately.',
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
            ),
            const Gap(Spacing.normal),
            ElevatedButton(
              onPressed: () => sosDialog(context),
              style: ElevatedButtonPrimaryStyle(context, buttonColor: context.colorScheme.error),
              child: const Text('Send SOS'),
            ),
          ],
        ),
      ),
      appBar: const CustomAppBar(title: 'Emergency'),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: Column(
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
            CommonTextField(
              maxLines: 3,
              textInputAction: TextInputAction.done,
              controller: _emergencyController,
              inputFieldLabel: 'Emergency note',
              hintText: 'Please enter emergency note',
            ),
            const Gap(Spacing.xxxLarge),
          ],
        ),
      ),
    );
  }
}
