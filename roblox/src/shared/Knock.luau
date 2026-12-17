-- Pushes a fighter with a short burst of velocity (works on whichever machine simulates the body)
return function(hrp: BasePart, hum: Humanoid, v: Vector3, down: number?)
	local att = hrp:FindFirstChild("RootAttachment") :: Attachment?
	if not att then
		local a = Instance.new("Attachment")
		a.Name = "KnockAttachment"
		a.Parent = hrp
		att = a
	end
	local lv = Instance.new("LinearVelocity")
	lv.Attachment0 = att
	lv.MaxForce = math.huge
	lv.RelativeTo = Enum.ActuatorRelativeTo.World
	lv.VectorVelocity = v
	lv.Parent = hrp
	task.delay(0.12, function()
		lv:Destroy()
	end)
	if down and down > 0 then
		hum:ChangeState(Enum.HumanoidStateType.FallingDown)
		task.delay(down, function()
			if hum.Parent and hum.Health > 0 then
				hum:ChangeState(Enum.HumanoidStateType.GettingUp)
			end
		end)
	end
end
